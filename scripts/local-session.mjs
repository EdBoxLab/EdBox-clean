export const signIn = async () => {
  const response = await fetch('http://127.0.0.1:54321/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dev@edbox.local', password: 'edbox-local' }),
  });
  const session = await response.json();
  return { session, value: `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}` };
};
