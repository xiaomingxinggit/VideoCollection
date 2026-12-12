import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyIdentity } from '../server/collector/platforms.mjs';

test('千川以广告主识别目标，保留所属店铺，拒绝同店不同推广账户', () => {
  const header = { name: '演示店-6', accountId: '12' };
  const account = {
    status_code: 0, data: {
      accountInfo: { advId: '12', advName: '演示店-6' },
      shopInfo: { shopId: '91', shopName: '演示店' },
    },
  };
  assert.deepEqual(verifyIdentity('qianchuan', header, account), {
    name: '演示店-6', accountId: '12', shopId: '91', shopName: '演示店',
  });
  assert.throws(() => verifyIdentity('qianchuan', { ...header, name: '演示店' }, account), /账户/);
  assert.throws(() => verifyIdentity('qianchuan', { ...header, accountId: '13' }, account), /账户/);
  assert.throws(() => verifyIdentity('qianchuan', header, { ...account, status_code: 1 }), /账户/);
  assert.throws(() => verifyIdentity('qianchuan', header, { status_code: 0 }), /账户/);
});

test('罗盘要求页头、当前视角和登录账户一致，拒绝缺失、过期或串店的响应', () => {
  const header = { name: '演示店' };
  const account = { st: 0, data: { account_id: '91', account_name: '演示店' } };
  const shop = { st: 0, data: { shop_id: '91' } };
  assert.deepEqual(verifyIdentity('compass', header, account, shop), {
    name: '演示店', accountId: '91', shopId: '91', shopName: '演示店',
  });
  assert.throws(() => verifyIdentity('compass', { name: '另一店' }, account, shop), /店铺/);
  assert.throws(() => verifyIdentity('compass', header, account, { st: 0, data: { shop_id: '92' } }), /店铺/);
  assert.throws(() => verifyIdentity('compass', header, account, { ...shop, st: 1 }), /店铺/);
  assert.throws(() => verifyIdentity('compass', header, account), /店铺/);
  assert.throws(() => verifyIdentity('compass', header, undefined, shop), /店铺/);
});
