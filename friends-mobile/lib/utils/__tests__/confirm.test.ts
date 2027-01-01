import { confirmDestructive, registerAlertHost, type AlertButton } from '../confirm';

jest.mock('react-native', () => ({ Alert: { alert: jest.fn() } }));

it('tells the user when the confirmed action fails', async () => {
  const shown: { title: string; buttons?: AlertButton[] }[] = [];
  registerAlertHost((title, _message, buttons) => shown.push({ title, buttons }));
  confirmDestructive({ title: 'Delete?', onConfirm: async () => { throw new Error('params: secret note'); } });
  shown[0].buttons!.find((b) => b.style === 'destructive')!.onPress!();
  await new Promise((r) => setTimeout(r, 0));
  expect(shown).toHaveLength(2);
  expect(JSON.stringify(shown[1])).not.toContain('secret note');
});
