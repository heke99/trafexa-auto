// Store only a random idempotency key and the original start time in this tab.
// The server checks the original payload, so no form data or hash is needed.
export type Attempt = { id: string; startedAt: number };
export function validAttempt(attempt: Attempt, lifetime: number) {
  const age = Date.now() - attempt.startedAt;
  return Number.isSafeInteger(attempt.startedAt) && age>=0 && age<lifetime
    && typeof attempt.id==='string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(attempt.id);
}
export function readAttempt(key: string,lifetime: number): Attempt|null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (value && validAttempt(value,lifetime)) return {id:value.id,startedAt:value.startedAt};
    if (value) sessionStorage.removeItem(key);
  } catch { /* Storage is optional. The open form still retains its attempt. */ }
  return null;
}
export function writeAttempt(key: string, value: Attempt|null) {
  try {
    if (value) sessionStorage.setItem(key,JSON.stringify({id:value.id,startedAt:value.startedAt}));
    else sessionStorage.removeItem(key);
  } catch { /* Private browsing may disable storage. */ }
}
