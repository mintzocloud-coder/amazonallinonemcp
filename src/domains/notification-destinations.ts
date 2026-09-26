import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const LIST:OperationDescriptor={
  id:'notifications.getDestinations.v1',
  method:'GET',
  path:'/notifications/v1/destinations',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};
const GET:OperationDescriptor={
  id:'notifications.getDestination.v1',
  method:'GET',
  path:'/notifications/v1/destinations/{destinationId}',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};
const CREATE:OperationDescriptor={
  id:'notifications.createDestination.v1',
  method:'POST',
  path:'/notifications/v1/destinations',
  risk:'reversible-write',
  defaultRatePerSecond:1,
  defaultBurst:5
};
const DELETE:OperationDescriptor={
  id:'notifications.deleteDestination.v1',
  method:'DELETE',
  path:'/notifications/v1/destinations/{destinationId}',
  risk:'reversible-write',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export class NotificationDestinationsService {
  constructor(private readonly client:AmazonClient) {}

  list(marketplaceId:string) {
    return this.client.request(LIST,marketplaceId);
  }

  get(marketplaceId:string,destinationId:string) {
    return this.client.request(
      {...GET,path:GET.path.replace('{destinationId}',encodeURIComponent(destinationId))},
      marketplaceId
    );
  }

  create(marketplaceId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request(CREATE,marketplaceId,{body});
  }

  delete(marketplaceId:string,destinationId:string,approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request(
      {...DELETE,path:DELETE.path.replace('{destinationId}',encodeURIComponent(destinationId))},
      marketplaceId
    );
  }
}
