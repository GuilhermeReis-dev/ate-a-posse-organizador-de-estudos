import { describe, expect, it } from 'vitest';
import codigo from './Cronometro.tsx?raw';

describe('Cronômetro Caveira', () => {
  it('não pede permissão de notificação ao iniciar', () => {
    expect(codigo).not.toContain('Notification');
  });
});
