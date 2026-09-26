import { describe, it, vi } from 'vitest';
import { SellerWalletService } from '../../src/domains/seller-wallet.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'sellerWallet.listAccounts.2024-03-01',
  'sellerWallet.getAccount.2024-03-01',
  'sellerWallet.getBalance.2024-03-01',
  'sellerWallet.listAccountTransactions.2024-03-01',
  'sellerWallet.getTransaction.2024-03-01',
  'sellerWallet.getTransferPreview.2024-03-01', // covered by tests/finance-wallet-transfers.test.ts
  'sellerWallet.createWalletTransaction.2024-03-01', // covered by tests/finance-wallet-transfers.test.ts
  'sellerWallet.listTransferSchedules.2024-03-01', // covered by tests/finance-wallet-transfers.test.ts
  'sellerWallet.getTransferSchedule.2024-03-01', // covered by tests/finance-wallet-transfers.test.ts
  'sellerWallet.createTransferSchedule.2024-03-01', // covered by tests/finance-wallet-transfers.test.ts
  'sellerWallet.updateTransferSchedule.2024-03-01', // covered by tests/finance-wallet-transfers.test.ts
  'sellerWallet.deleteTransferSchedule.2024-03-01', // covered by tests/finance-wallet-transfers.test.ts
];

export function defineContractTests() {
  describe('seller-wallet http contract', () => {
    it('listAccounts -> GET /finances/transfers/wallet/2024-03-01/accounts', async () => {
      const request = mockRequest();
      const svc = new SellerWalletService({ request } as any);
      await svc.listAccounts('ATVPDKIKX0DER');
      assertContract(request, 'sellerWallet.listAccounts.2024-03-01', '/finances/transfers/wallet/2024-03-01/accounts');
    });
    it('getAccount -> GET /finances/transfers/wallet/2024-03-01/accounts/{accountId}', async () => {
      const request = mockRequest();
      const svc = new SellerWalletService({ request } as any);
      await svc.getAccount('ATVPDKIKX0DER', 'ACCOUNT1');
      assertContract(request, 'sellerWallet.getAccount.2024-03-01', '/finances/transfers/wallet/2024-03-01/accounts/ACCOUNT1');
    });
    it('getBalance -> GET /finances/transfers/wallet/2024-03-01/accounts/{accountId}/balance', async () => {
      const request = mockRequest();
      const svc = new SellerWalletService({ request } as any);
      await svc.getBalance('ATVPDKIKX0DER', 'ACCOUNT1');
      assertContract(request, 'sellerWallet.getBalance.2024-03-01', '/finances/transfers/wallet/2024-03-01/accounts/ACCOUNT1/balance');
    });
    it('listTransactions -> GET /finances/transfers/wallet/2024-03-01/transactions', async () => {
      const request = mockRequest();
      const svc = new SellerWalletService({ request } as any);
      await svc.listTransactions('ATVPDKIKX0DER', {accountId:'x'});
      assertContract(request, 'sellerWallet.listAccountTransactions.2024-03-01', '/finances/transfers/wallet/2024-03-01/transactions');
    });
    it('getTransaction -> GET /finances/transfers/wallet/2024-03-01/transactions/{transactionId}', async () => {
      const request = mockRequest();
      const svc = new SellerWalletService({ request } as any);
      await svc.getTransaction('ATVPDKIKX0DER', 'TRANSACTION1');
      assertContract(request, 'sellerWallet.getTransaction.2024-03-01', '/finances/transfers/wallet/2024-03-01/transactions/TRANSACTION1');
    });
  });
}
