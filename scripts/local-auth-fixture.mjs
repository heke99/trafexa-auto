import {randomUUID} from 'node:crypto';
import {localSql} from './local-state.mjs';

// The first admin cannot be invited by an existing admin. Use only the
// documented fixture-import path in the named local Postgres container.
// No trigger changes, remote URL, updates to existing accounts or mail.
export function createLocalFixture(email, password) {
  if (typeof email !== 'string' || !/^[a-z0-9._+-]{1,64}@example\.invalid$/.test(email)
    || typeof password !== 'string' || !/^[a-zA-Z0-9_!+.-]{12,72}$/.test(password)) {
    throw Error('Expected a synthetic local fixture');
  }
  const id = randomUUID();
  try {
    localSql(`begin;
      insert into auth.users (
        instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,
        raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,
        recovery_token,email_change_token_new,email_change,email_change_token_current,reauthentication_token
      ) values (
        '00000000-0000-0000-0000-000000000000','${id}','authenticated','authenticated','${email}',
        extensions.crypt('${password}',extensions.gen_salt('bf',10)),now(),
        '{"provider":"email","providers":["email"]}','{}',now(),now(),'','','','','',''
      );
      insert into auth.identities (provider_id,user_id,identity_data,provider,created_at,updated_at)
      values ('${id}','${id}',jsonb_build_object('sub','${id}','email','${email}','email_verified',true),'email',now(),now());
      commit;`);
  } catch {
    throw Error('Could not insert a new local Auth fixture');
  }
  return id;
}
