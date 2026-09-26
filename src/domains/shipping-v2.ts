import { randomUUID } from 'node:crypto';
import type { AmazonClient } from '../core/amazon-client.js';
import type {
  OperationDescriptor,
  RiskLevel
} from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import {
  verificationEvidence
} from '../core/verification.js';

const op=(
  id:string,
  method:OperationDescriptor['method'],
  path:string,
  risk:RiskLevel='read'
):OperationDescriptor=>({
  id:`shipping.${id}.v2`,
  method,
  path,
  risk,
  defaultRatePerSecond:1,
  defaultBurst:5
});

export const OPS= {
  rates:op(
    'getRates',
    'POST',
    '/shipping/v2/shipments/rates'
  ),
  directPurchase:op(
    'directPurchaseShipment',
    'POST',
    '/shipping/v2/shipments/directPurchase',
    'high-risk-write'
  ),
  purchase:op(
    'purchaseShipment',
    'POST',
    '/shipping/v2/shipments',
    'high-risk-write'
  ),
  oneClick:op(
    'oneClickShipment',
    'POST',
    '/shipping/v2/oneClickShipment',
    'high-risk-write'
  ),
  tracking:op(
    'getTracking',
    'GET',
    '/shipping/v2/tracking'
  ),
  documents:op(
    'getShipmentDocuments',
    'GET',
    '/shipping/v2/shipments/{shipmentId}/documents'
  ),
  cancel:op(
    'cancelShipment',
    'PUT',
    '/shipping/v2/shipments/{shipmentId}/cancel',
    'high-risk-write'
  ),
  additionalInputs:op(
    'getAdditionalInputs',
    'GET',
    '/shipping/v2/shipments/additionalInputs/schema'
  ),
  carrierFormInputs:op(
    'getCarrierAccountFormInputs',
    'GET',
    '/shipping/v2/carrierAccountFormInputs'
  ),
  carrierAccounts:op(
    'getCarrierAccounts',
    'PUT',
    '/shipping/v2/carrierAccounts'
  ),
  createClaim:op(
    'createClaim',
    'POST',
    '/shipping/v2/claims',
    'high-risk-write'
  ),
  ndrFeedback:op(
    'submitNdrFeedback',
    'POST',
    '/shipping/v2/ndrFeedback',
    'high-risk-write'
  ),
  collectionForm:op(
    'generateCollectionForm',
    'POST',
    '/shipping/v2/collectionForms',
    'high-risk-write'
  ),
  collectionFormHistory:op(
    'getCollectionFormHistory',
    'PUT',
    '/shipping/v2/collectionForms/history'
  ),
  collectionFormGet:op(
    'getCollectionForm',
    'GET',
    '/shipping/v2/collectionForms/{collectionFormId}'
  ),
  unmanifestedShipments:op(
    'getUnmanifestedShipments',
    'PUT',
    '/shipping/v2/unmanifestedShipments'
  ),
  linkCarrierAccount:op(
    'linkCarrierAccount',
    'POST',
    '/shipping/v2/carrierAccounts/{carrierId}',
    'high-risk-write'
  ),
  unlinkCarrierAccount:op(
    'unlinkCarrierAccount',
    'PUT',
    '/shipping/v2/carrierAccounts/{carrierId}/unlink',
    'high-risk-write'
  ),
  accessPoints:op(
    'getAccessPoints',
    'GET',
    '/shipping/v2/accessPoints'
  )
} as const;

interface PurchaseResult {
  shipmentId?:string;
  packageDocumentDetails?:unknown[];
  promise?:unknown;
  benefits?:unknown;
}

interface DirectPurchaseResult {
  shipmentId?:string;
  packageDocumentDetailList?:unknown[];
}

interface OneClickResult {
  shipmentId?:string;
  packageDocumentDetails?:unknown[];
  promise?:unknown;
  carrier?:unknown;
  service?:unknown;
  totalCharge?:unknown;
}

export class ShippingV2Service {
  constructor(private readonly client:AmazonClient) {}

  private headers(
    shippingBusinessId?:string,
    extra:Record<string,string>={}
  ):Record<string,string>|undefined {
    const headers:Record<string,string>={
      ...extra
    };

    if(shippingBusinessId){
      headers['x-amzn-shipping-business-id']=
        shippingBusinessId;
    }

    return Object.keys(headers).length
      ? headers
      : undefined;
  }

  getRates(
    marketplaceId:string,
    body:unknown,
    shippingBusinessId?:string
  ) {
    return this.client.request(
      OPS.rates,
      marketplaceId,
      {
        body,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );
  }

  async directPurchaseShipment(
    marketplaceId:string,
    body:unknown,
    approved=false,
    shippingBusinessId?:string,
    idempotencyKey:string=randomUUID(),
    locale?:string
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const extra:Record<string,string>={
      'x-amzn-IdempotencyKey':
        idempotencyKey
    };

    if(locale){
      extra.locale=locale;
    }

    const result=await this.client.request<{
      payload?:DirectPurchaseResult;
    }>(
      OPS.directPurchase,
      marketplaceId,
      {
        body,
        headers:this.headers(
          shippingBusinessId,
          extra
        )
      }
    );

    const mismatches:string[]=[];

    if(!result.payload?.shipmentId){
      mismatches.push(
        '$.payload.shipmentId: missing purchased shipment ID'
      );
    }

    return {
      result,
      idempotencyKey,
      ...verificationEvidence(
        result,
        mismatches
      )
    };
  }

  async purchaseShipment(
    marketplaceId:string,
    body:unknown,
    approved=false,
    shippingBusinessId?:string,
    idempotencyKey:string=randomUUID()
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request<{
      payload?:PurchaseResult;
    }>(
      OPS.purchase,
      marketplaceId,
      {
        body,
        headers:this.headers(
          shippingBusinessId,
          {
            'x-amzn-IdempotencyKey':
              idempotencyKey
          }
        )
      }
    );

    const mismatches:string[]=[];

    if(!result.payload?.shipmentId){
      mismatches.push(
        '$.payload.shipmentId: missing purchased shipment ID'
      );
    }

    if(
      !Array.isArray(
        result.payload?.packageDocumentDetails
      )
    ){
      mismatches.push(
        '$.payload.packageDocumentDetails: missing package documents'
      );
    }

    if(result.payload?.promise===undefined){
      mismatches.push(
        '$.payload.promise: missing delivery promise'
      );
    }

    return {
      result,
      idempotencyKey,
      ...verificationEvidence(
        result,
        mismatches
      )
    };
  }

  async oneClickShipment(
    marketplaceId:string,
    body:unknown,
    approved=false,
    shippingBusinessId?:string
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request<{
      payload?:OneClickResult;
    }>(
      OPS.oneClick,
      marketplaceId,
      {
        body,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );

    const mismatches:string[]=[];

    if(!result.payload?.shipmentId){
      mismatches.push(
        '$.payload.shipmentId: missing purchased shipment ID'
      );
    }

    if(
      !Array.isArray(
        result.payload?.packageDocumentDetails
      )
    ){
      mismatches.push(
        '$.payload.packageDocumentDetails: missing package documents'
      );
    }

    for(const field of [
      'promise',
      'carrier',
      'service',
      'totalCharge'
    ] as const){
      if(result.payload?.[field]===undefined){
        mismatches.push(
          '$.payload.'+field+
          ': missing required purchase evidence'
        );
      }
    }

    return {
      result,
      ...verificationEvidence(
        result,
        mismatches
      )
    };
  }

  getTracking(
    marketplaceId:string,
    query:Record<
      string,
      string|number|boolean|undefined
    >,
    shippingBusinessId?:string
  ) {
    return this.client.request(
      OPS.tracking,
      marketplaceId,
      {
        query,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );
  }

  getShipmentDocuments(
    marketplaceId:string,
    shipmentId:string,
    query:Record<
      string,
      string|number|boolean|undefined
    >={},
    shippingBusinessId?:string
  ) {
    const path=OPS.documents.path.replace(
      '{shipmentId}',
      encodeURIComponent(shipmentId)
    );

    return this.client.request(
      {
        ...OPS.documents,
        path
      },
      marketplaceId,
      {
        query,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );
  }

  async cancelShipment(
    marketplaceId:string,
    shipmentId:string,
    approved=false,
    shippingBusinessId?:string
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const path=OPS.cancel.path.replace(
      '{shipmentId}',
      encodeURIComponent(shipmentId)
    );

    const result=await this.client.request<{
      payload?:Record<string,unknown>;
    }>(
      {
        ...OPS.cancel,
        path
      },
      marketplaceId,
      {
        headers:this.headers(
          shippingBusinessId
        )
      }
    );

    // Amazon Shipping v2 cancelShipment returns an empty result object
    // and exposes no shipment-status GET operation. A 200 response proves
    // acceptance of the cancellation request, not the eventual refund or
    // carrier-side cancellation postcondition.
    return {
      result,
      verified:false,
      verificationStatus:'pending' as const,
      readBack:result,
      mismatches:[
        'Amazon Shipping v2 has no authoritative shipment-status read operation to verify the eventual cancellation postcondition'
      ]
    };
  }

  getAdditionalInputs(
    marketplaceId:string,
    query:Record<
      string,
      string|number|boolean|undefined
    >,
    shippingBusinessId?:string
  ) {
    return this.client.request(
      OPS.additionalInputs,
      marketplaceId,
      {
        query,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );
  }

  getCarrierAccountFormInputs(
    marketplaceId:string,
    query:Record<
      string,
      string|number|boolean|undefined
    >,
    shippingBusinessId?:string
  ) {
    return this.client.request(
      OPS.carrierFormInputs,
      marketplaceId,
      {
        query,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );
  }

  getCarrierAccounts(
    marketplaceId:string,
    body:unknown,
    shippingBusinessId?:string
  ) {
    return this.client.request(
      OPS.carrierAccounts,
      marketplaceId,
      {
        body,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );
  }

  async createClaim(
    marketplaceId:string,
    body:unknown,
    approved=false,
    shippingBusinessId?:string
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request<{
      claimId?:string;
    }>(
      OPS.createClaim,
      marketplaceId,
      {
        body,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );

    const mismatches:string[]=[];

    if(!result.claimId){
      mismatches.push(
        '$.claimId: missing created claim ID'
      );
    }

    return {
      result,
      ...verificationEvidence(
        result,
        mismatches
      )
    };
  }

  async submitNdrFeedback(
    marketplaceId:string,
    body:unknown,
    approved=false,
    shippingBusinessId?:string
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request(
      OPS.ndrFeedback,
      marketplaceId,
      {
        body,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );

    // submitNdrFeedback returns 204 with no response body, so a 2xx proves
    // acceptance of the feedback, not the eventual delivery outcome.
    return {
      result,
      verified:false,
      verificationStatus:'pending' as const,
      readBack:result,
      mismatches:[
        'Amazon Shipping v2 submitNdrFeedback returns 204 with no body; there is no authoritative read operation to verify the eventual NDR outcome'
      ]
    };
  }

  async generateCollectionForm(
    marketplaceId:string,
    body:unknown,
    approved=false,
    shippingBusinessId?:string,
    idempotencyKey:string=randomUUID()
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request<{
      collectionsFormDocument?:unknown;
    }>(
      OPS.collectionForm,
      marketplaceId,
      {
        body,
        headers:this.headers(
          shippingBusinessId,
          {
            'x-amzn-IdempotencyKey':
              idempotencyKey
          }
        )
      }
    );

    const mismatches:string[]=[];

    if(result.collectionsFormDocument===undefined){
      mismatches.push(
        '$.collectionsFormDocument: missing generated collection form document'
      );
    }

    return {
      result,
      idempotencyKey,
      ...verificationEvidence(
        result,
        mismatches
      )
    };
  }

  getCollectionFormHistory(
    marketplaceId:string,
    body:unknown,
    shippingBusinessId?:string
  ) {
    return this.client.request(
      OPS.collectionFormHistory,
      marketplaceId,
      {
        body,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );
  }

  getCollectionForm(
    marketplaceId:string,
    collectionFormId:string,
    shippingBusinessId?:string
  ) {
    const path=OPS.collectionFormGet.path.replace(
      '{collectionFormId}',
      encodeURIComponent(collectionFormId)
    );

    return this.client.request(
      {
        ...OPS.collectionFormGet,
        path
      },
      marketplaceId,
      {
        headers:this.headers(
          shippingBusinessId
        )
      }
    );
  }

  getUnmanifestedShipments(
    marketplaceId:string,
    body:unknown,
    shippingBusinessId?:string
  ) {
    return this.client.request(
      OPS.unmanifestedShipments,
      marketplaceId,
      {
        body,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );
  }

  async linkCarrierAccount(
    marketplaceId:string,
    carrierId:string,
    body:unknown,
    approved=false,
    shippingBusinessId?:string
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const path=OPS.linkCarrierAccount.path.replace(
      '{carrierId}',
      encodeURIComponent(carrierId)
    );

    const result=await this.client.request<{
      accountId?:string;
      registrationStatus?:string;
    }>(
      {
        ...OPS.linkCarrierAccount,
        path
      },
      marketplaceId,
      {
        body,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );

    const mismatches:string[]=[];

    if(!result.accountId){
      mismatches.push(
        '$.accountId: missing linked carrier account ID'
      );
    }

    return {
      result,
      ...verificationEvidence(
        result,
        mismatches
      )
    };
  }

  async unlinkCarrierAccount(
    marketplaceId:string,
    carrierId:string,
    body:unknown,
    approved=false,
    shippingBusinessId?:string
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const path=OPS.unlinkCarrierAccount.path.replace(
      '{carrierId}',
      encodeURIComponent(carrierId)
    );

    const result=await this.client.request<{
      isUnlinked?:boolean;
    }>(
      {
        ...OPS.unlinkCarrierAccount,
        path
      },
      marketplaceId,
      {
        body,
        headers:this.headers(
          shippingBusinessId
        )
      }
    );

    const mismatches:string[]=[];

    if(result.isUnlinked!==true){
      mismatches.push(
        '$.isUnlinked: carrier account unlink not confirmed'
      );
    }

    return {
      result,
      ...verificationEvidence(
        result,
        mismatches
      )
    };
  }

  getAccessPoints(
    marketplaceId:string,
    accessPointTypes:string[],
    countryCode:string,
    postalCode:string,
    shippingBusinessId?:string
  ) {
    return this.client.request(
      OPS.accessPoints,
      marketplaceId,
      {
        query:{
          accessPointTypes:accessPointTypes.join(','),
          countryCode,
          postalCode
        },
        headers:this.headers(
          shippingBusinessId
        )
      }
    );
  }
}
