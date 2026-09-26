import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';

export const LIST:OperationDescriptor={
  id:'notifications.getDestinations.v1',
  method:'GET',
  path:'/notifications/v1/destinations',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const GET:OperationDescriptor={
  id:'notifications.getDestination.v1',
  method:'GET',
  path:'/notifications/v1/destinations/{destinationId}',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const CREATE:OperationDescriptor={
  id:'notifications.createDestination.v1',
  method:'POST',
  path:'/notifications/v1/destinations',
  risk:'reversible-write',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const DELETE:OperationDescriptor={
  id:'notifications.deleteDestination.v1',
  method:'DELETE',
  path:'/notifications/v1/destinations/{destinationId}',
  risk:'reversible-write',
  defaultRatePerSecond:1,
  defaultBurst:5
};

interface Destination {
  name?:string;
  destinationId?:string;
  resource?:unknown;
}

interface DestinationResponse {
  payload?:Destination;
  errors?:unknown;
}

interface DestinationsResponse {
  payload?:Destination[];
  errors?:unknown;
}

export class NotificationDestinationsService {
  constructor(private readonly client:AmazonClient) {}

  list(marketplaceId:string) {
    return this.client.request<DestinationsResponse>(
      LIST,
      marketplaceId
    );
  }

  get(
    marketplaceId:string,
    destinationId:string
  ) {
    return this.client.request<DestinationResponse>(
      {
        ...GET,
        path:GET.path.replace(
          '{destinationId}',
          encodeURIComponent(destinationId)
        )
      },
      marketplaceId
    );
  }

  async create(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'reversible-write',
      approved
    });

    const result=await this.client.request<DestinationResponse>(
      CREATE,
      marketplaceId,
      {body}
    );

    const id=result.payload?.destinationId;
    if(!id){
      throw new Error(
        'Notifications createDestination returned no destinationId'
      );
    }

    const readBack=await this.get(
      marketplaceId,
      id
    );

    const mismatches=[
      ...deepSubsetMismatches(
        readBack.payload?.destinationId,
        id,
        '$.payload.destinationId'
      ),
      ...deepSubsetMismatches(
        readBack.payload?.name,
        result.payload?.name,
        '$.payload.name'
      ),
      ...deepSubsetMismatches(
        readBack.payload?.resource,
        result.payload?.resource,
        '$.payload.resource'
      )
    ];

    return {
      result,
      ...verificationEvidence(
        readBack,
        mismatches
      )
    };
  }

  async delete(
    marketplaceId:string,
    destinationId:string,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'reversible-write',
      approved
    });

    const result=await this.client.request(
      {
        ...DELETE,
        path:DELETE.path.replace(
          '{destinationId}',
          encodeURIComponent(destinationId)
        )
      },
      marketplaceId
    );

    const readBack=await this.list(
      marketplaceId
    );

    const stillPresent=(readBack.payload??[])
      .some(
        destination=>
          destination.destinationId===destinationId
      );

    return {
      result,
      ...verificationEvidence(
        readBack,
        stillPresent
          ? [
              '$.payload: deleted destination is still present: '+
              destinationId
            ]
          : []
      )
    };
  }
}
