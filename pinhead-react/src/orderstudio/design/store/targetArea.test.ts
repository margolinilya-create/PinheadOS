import { describe, it, expect, beforeEach } from 'vitest';
import { useDesignStore } from './useDesignStore';

const state = () => useDesignStore.getState();

beforeEach(() => {
  state().reset();
  state().bind('o', 'a');
});

describe('место следующего макета — только для интерфейса', () => {
  it('выбор нанесения сбрасывает, снятие выбора — нет', () => {
    state().setTargetArea('label');
    state().select(null);
    expect(state().targetAreaId).toBe('label');
    state().select('p-1');
    expect(state().targetAreaId).toBeNull();
  });

  it('смена вида, позиции и сброс — тоже', () => {
    state().setTargetArea('label');
    state().setView('back');
    expect(state().targetAreaId).toBeNull();
    state().setTargetArea('label');
    state().bind('o', 'b');
    expect(state().targetAreaId).toBeNull();
    state().setTargetArea('label');
    state().reset();
    expect(state().targetAreaId).toBeNull();
  });
});
