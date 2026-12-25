// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MIGRATIONS_DIR, withoutComments } from './migrations.testutil';

/**
 * Сторож закрытого бакета `storage-backup` (сессия 68).
 *
 * В бакете лежит прежняя копия файлов компании. Копию базы и файлов теперь
 * делает сам сервер (`docs/OPERATIONS.md`), workflow GitHub убран 25.12.2026,
 * но бакет ещё есть: сторож держит его закрытым.
 */

const BACKUP_BUCKET = 'storage-backup';

/** Бакеты, которые заводят миграции: `insert into storage.buckets … values ('<id>', …)` */
function bucketsFromMigrations(): Map<string, string> {
  const found = new Map<string, string>();
  const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    const sql = withoutComments(readFileSync(join(MIGRATIONS_DIR, f), 'utf8'));
    const re = /insert into storage\.buckets[^;]*?values\s*\(\s*'([\w-]+)'[^;]*;/gi;
    for (const m of sql.matchAll(re)) found.set(m[1], m[0]);
  }
  return found;
}

describe('бакет копии приватный и без политик', () => {
  const buckets = bucketsFromMigrations();

  it('миграции заводят бакет копии с public = false', () => {
    const stmt = buckets.get(BACKUP_BUCKET);
    expect(stmt, 'бакет копии не заведён ни одной миграцией').toBeTruthy();
    expect(stmt).toMatch(new RegExp(`'${BACKUP_BUCKET}',\\s*'${BACKUP_BUCKET}',\\s*false`));
  });

  it('ни одна политика ни в одной миграции не открывает бакет копии', () => {
    // Политик для него нет вовсе: читать и писать может только service_role
    const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql'));
    for (const f of files) {
      const sql = withoutComments(readFileSync(join(MIGRATIONS_DIR, f), 'utf8'));
      for (const m of sql.matchAll(/create policy[\s\S]*?;/gi)) {
        expect(m[0], `${f}: политика упоминает ${BACKUP_BUCKET}`).not.toContain(BACKUP_BUCKET);
      }
    }
  });
});
