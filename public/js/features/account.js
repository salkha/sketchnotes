import { choose, reportErrors } from '../ui/feedback.js';

/** Logging out. Unsaved changes are saved first. */
export function setupAccount({ api, commands, session, canvas }) {
  async function logout() {
    canvas.settle();
    if (!(await session.flush())) {
      const choice = await choose({
        title: "Some changes aren't saved",
        text: 'If you log out now, your latest changes will be lost.',
        options: [
          { value: 'stay', label: 'Stay logged in', primary: true },
          { value: 'logout', label: 'Log out anyway' },
        ],
      });
      if (choice !== 'logout') return;
    }
    await api.logout();
    window.location.replace('/login.html');
  }

  commands.register({
    id: 'account.logout',
    title: 'Log out',
    group: 'Account',
    icon: 'logout',
    toolbar: { order: 40 },
    run: () => reportErrors(logout),
  });
}
