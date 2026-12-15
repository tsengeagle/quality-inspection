import { ActorContext } from './actor-context.model';

/**
 * 「身分」的識別（D-182，IDENTITY-01）：使用者、院區、目前角色、持有的角色（不看順序）。
 * 這四樣任何一樣不同就是身分改變；顯示名稱不算。九個頁面都用這一個函式，不各寫各的。
 */
export function actorIdentityKey(context: ActorContext): string {
  return JSON.stringify([
    context.userId, context.hospitalId, context.currentRole, [...context.roles].sort()
  ]);
}
