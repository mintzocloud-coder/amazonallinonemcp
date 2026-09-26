import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

const op=(id:string,path:string):OperationDescriptor=>({
  id:`sellerWallet.${id}.2024-03-01`,method:'GET',path,risk:'read',defaultRatePerSecond:1,defaultBurst:1
});
const ACCOUNTS=op('listAccounts','/finances/transfers/wallet/2024-03-01/accounts');
const ACCOUNT=op('getAccount','/finances/transfers/wallet/2024-03-01/accounts/{accountId}');
const BALANCE=op('getBalance','/finances/transfers/wallet/2024-03-01/accounts/{accountId}/balance');
const TRANSACTIONS=op('listAccountTransactions','/finances/transfers/wallet/2024-03-01/transactions');
const TRANSACTION=op('getTransaction','/finances/transfers/wallet/2024-03-01/transactions/{transactionId}');

export class SellerWalletService {
  constructor(private readonly client:AmazonClient) {}

  listAccounts(marketplaceId:string) {
    return this.client.request(ACCOUNTS,marketplaceId,{query:{marketplaceId}});
  }

  getAccount(marketplaceId:string,accountId:string) {
    return this.client.request(
      {...ACCOUNT,path:ACCOUNT.path.replace('{accountId}',encodeURIComponent(accountId))},
      marketplaceId,{query:{marketplaceId}}
    );
  }

  getBalance(marketplaceId:string,accountId:string) {
    return this.client.request(
      {...BALANCE,path:BALANCE.path.replace('{accountId}',encodeURIComponent(accountId))},
      marketplaceId,{query:{marketplaceId}}
    );
  }

  listTransactions(marketplaceId:string,input:{
    accountId:string;
    nextPageToken?:string;
    pageSize?:number;
    createdAfter?:string;
    createdBefore?:string;
  }) {
    return this.client.request(TRANSACTIONS,marketplaceId,{query:{
      accountId:input.accountId,
      marketplaceId,
      nextPageToken:input.nextPageToken,
      pageSize:input.pageSize,
      createdAfter:input.createdAfter,
      createdBefore:input.createdBefore
    }});
  }

  getTransaction(marketplaceId:string,transactionId:string) {
    return this.client.request(
      {...TRANSACTION,path:TRANSACTION.path.replace('{transactionId}',encodeURIComponent(transactionId))},
      marketplaceId,{query:{marketplaceId}}
    );
  }
}
