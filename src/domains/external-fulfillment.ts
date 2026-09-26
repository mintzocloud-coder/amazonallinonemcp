import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor, RiskLevel } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';

const op=(
  id:string,
  method:OperationDescriptor['method'],
  path:string,
  risk:RiskLevel='read'
):OperationDescriptor=>({
  id:`externalFulfillment.${id}`,
  method,
  path,
  risk,
  defaultRatePerSecond:1,
  defaultBurst:5
});

const INVOICE_PATH=
  '/externalFulfillment/2024-09-11/shipments/{shipmentId}/invoice';

export const OPS= {
  shipments:op(
    'getShipments.2024-09-11',
    'GET',
    '/externalFulfillment/2024-09-11/shipments'
  ),
  shipment:op(
    'getShipment.2024-09-11',
    'GET',
    '/externalFulfillment/2024-09-11/shipments/{shipmentId}'
  ),
  process:op(
    'processShipment.2024-09-11',
    'POST',
    '/externalFulfillment/2024-09-11/shipments/{shipmentId}',
    'high-risk-write'
  ),
  packages:op(
    'createPackages.2024-09-11',
    'POST',
    '/externalFulfillment/2024-09-11/shipments/{shipmentId}/packages',
    'high-risk-write'
  ),
  updatePackage:op(
    'updatePackage.2024-09-11',
    'PUT',
    '/externalFulfillment/2024-09-11/shipments/{shipmentId}/packages/{packageId}',
    'high-risk-write'
  ),
  packageStatus:op(
    'updatePackageStatus.2024-09-11',
    'PATCH',
    '/externalFulfillment/2024-09-11/shipments/{shipmentId}/packages/{packageId}',
    'high-risk-write'
  ),
  shippingOptions:op(
    'retrieveShippingOptions.2024-09-11',
    'GET',
    '/externalFulfillment/2024-09-11/shipments/{shipmentId}/shippingOptions'
  ),
  invoice:op(
    'generateInvoice.2024-09-11',
    'POST',
    INVOICE_PATH,
    'high-risk-write'
  ),
  retrieveInvoice:op(
    'retrieveInvoice.2024-09-11',
    'GET',
    INVOICE_PATH
  ),
  shipLabels:op(
    'generateShipLabels.2024-09-11',
    'PUT',
    '/externalFulfillment/2024-09-11/shipments/{shipmentId}/shipLabels',
    'high-risk-write'
  ),
  inventory:op(
    'batchInventory.2024-09-11',
    'POST',
    '/externalFulfillment/inventory/2024-09-11/inventories',
    'high-risk-write'
  ),
  returns:op(
    'listReturns.2024-09-11',
    'GET',
    '/externalFulfillment/2024-09-11/returns'
  ),
  return:op(
    'getReturn.2024-09-11',
    'GET',
    '/externalFulfillment/2024-09-11/returns/{returnId}'
  )
} as const;

function bind(path:string,ids:Record<string,string>):string {
  let out=path;
  for(const [key,value] of Object.entries(ids)){
    out=out.replace(
      `{${key}}`,
      encodeURIComponent(value)
    );
  }
  return out;
}

function shipmentPackages(
  readBack:Record<string,unknown>
):unknown[] {
  return Array.isArray(readBack.packages)
    ? readBack.packages
    : [];
}

export class ExternalFulfillmentService {
  constructor(private readonly client:AmazonClient) {}

  listShipments(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.client.request(
      OPS.shipments,
      marketplaceId,
      {query}
    );
  }

  getShipment(
    marketplaceId:string,
    shipmentId:string
  ) {
    return this.client.request(
      {
        ...OPS.shipment,
        path:bind(
          OPS.shipment.path,
          {shipmentId}
        )
      },
      marketplaceId
    );
  }

  async processShipment(
    marketplaceId:string,
    shipmentId:string,
    operation:'CONFIRM'|'REJECT',
    body:unknown|undefined,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request(
      {
        ...OPS.process,
        path:bind(
          OPS.process.path,
          {shipmentId}
        )
      },
      marketplaceId,
      {
        query:{operation},
        body
      }
    );

    const readBack=
      await this.getShipment(
        marketplaceId,
        shipmentId
      ) as Record<string,unknown>;

    const expectedStatus=
      operation==='CONFIRM'
        ? 'CONFIRMED'
        : 'CANCELLED';

    const mismatches=
      readBack.status===expectedStatus
        ? []
        : [
            '$.status: operation '+
            operation+
            ' accepted but current shipment status is '+
            JSON.stringify(readBack.status)
          ];

    return {
      result,
      ...verificationEvidence(
        readBack,
        mismatches
      )
    };
  }

  async createPackages(
    marketplaceId:string,
    shipmentId:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request(
      {
        ...OPS.packages,
        path:bind(
          OPS.packages.path,
          {shipmentId}
        )
      },
      marketplaceId,
      {body}
    );

    const readBack=
      await this.getShipment(
        marketplaceId,
        shipmentId
      ) as Record<string,unknown>;

    const actualPackages=
      shipmentPackages(readBack);

    const requested=
      body&&typeof body==='object'&&
      Array.isArray(
        (body as Record<string,unknown>).packages
      )
        ? (body as Record<string,unknown>).packages as unknown[]
        : [];

    const mismatches:string[]=[];

    for(const expected of requested){
      if(!expected||typeof expected!=='object')continue;

      const expectedRecord=
        expected as Record<string,unknown>;
      const id=expectedRecord.id;

      const actual=
        actualPackages.find(item=>
          Boolean(item)&&
          typeof item==='object'&&
          (item as Record<string,unknown>).id===id
        );

      if(!actual){
        mismatches.push(
          '$.packages: missing package '+
          JSON.stringify(id)
        );
        continue;
      }

      mismatches.push(
        ...deepSubsetMismatches(
          actual,
          expectedRecord,
          '$.packages['+
          JSON.stringify(id)+
          ']'
        )
      );
    }

    return {
      result,
      ...verificationEvidence(
        readBack,
        mismatches
      )
    };
  }

  async updatePackage(
    marketplaceId:string,
    shipmentId:string,
    packageId:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request(
      {
        ...OPS.updatePackage,
        path:bind(
          OPS.updatePackage.path,
          {shipmentId,packageId}
        )
      },
      marketplaceId,
      {body}
    );

    const readBack=
      await this.getShipment(
        marketplaceId,
        shipmentId
      ) as Record<string,unknown>;

    const actual=
      shipmentPackages(readBack)
        .find(item=>
          Boolean(item)&&
          typeof item==='object'&&
          (item as Record<string,unknown>).id===packageId
        );

    const mismatches=
      actual
        ? deepSubsetMismatches(
            actual,
            body,
            '$.packages['+
            JSON.stringify(packageId)+
            ']'
          )
        : [
            '$.packages: missing package '+
            packageId
          ];

    return {
      result,
      ...verificationEvidence(
        readBack,
        mismatches
      )
    };
  }

  async updatePackageStatus(
    marketplaceId:string,
    shipmentId:string,
    packageId:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request(
      {
        ...OPS.packageStatus,
        path:bind(
          OPS.packageStatus.path,
          {shipmentId,packageId}
        )
      },
      marketplaceId,
      {body}
    );

    const readBack=
      await this.getShipment(
        marketplaceId,
        shipmentId
      ) as Record<string,unknown>;

    const actual=
      shipmentPackages(readBack)
        .find(item=>
          Boolean(item)&&
          typeof item==='object'&&
          (item as Record<string,unknown>).id===packageId
        );

    const mismatches=
      actual
        ? deepSubsetMismatches(
            actual,
            body,
            '$.packages['+
            JSON.stringify(packageId)+
            ']'
          )
        : [
            '$.packages: missing package '+
            packageId
          ];

    return {
      result,
      ...verificationEvidence(
        readBack,
        mismatches
      )
    };
  }

  retrieveShippingOptions(
    marketplaceId:string,
    shipmentId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.client.request(
      {
        ...OPS.shippingOptions,
        path:bind(
          OPS.shippingOptions.path,
          {shipmentId}
        )
      },
      marketplaceId,
      {query}
    );
  }

  retrieveInvoice(
    marketplaceId:string,
    shipmentId:string
  ) {
    return this.client.request(
      {
        ...OPS.retrieveInvoice,
        path:bind(
          OPS.retrieveInvoice.path,
          {shipmentId}
        )
      },
      marketplaceId
    );
  }

  async generateInvoice(
    marketplaceId:string,
    shipmentId:string,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request<{
      document?:unknown;
    }>(
      {
        ...OPS.invoice,
        path:bind(
          OPS.invoice.path,
          {shipmentId}
        )
      },
      marketplaceId
    );

    const readBack=
      await this.retrieveInvoice(
        marketplaceId,
        shipmentId
      ) as {
        document?:unknown;
      };

    const mismatches:string[]=[];

    if(result.document===undefined){
      mismatches.push(
        '$.result.document: generateInvoice returned no document'
      );
    }

    if(readBack.document===undefined){
      mismatches.push(
        '$.readBack.document: generated invoice is not retrievable yet'
      );
    }

    return {
      result,
      ...verificationEvidence(
        readBack,
        mismatches
      )
    };
  }

  async generateShipLabels(
    marketplaceId:string,
    shipmentId:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request<{
      packageShipLabelList?:unknown[];
    }>(
      {
        ...OPS.shipLabels,
        path:bind(
          OPS.shipLabels.path,
          {shipmentId}
        )
      },
      marketplaceId,
      {body}
    );

    const readBack=
      await this.getShipment(
        marketplaceId,
        shipmentId
      ) as Record<string,unknown>;

    const labels=
      Array.isArray(result.packageShipLabelList)
        ? result.packageShipLabelList
        : [];

    const mismatches:string[]=[];

    if(labels.length===0){
      mismatches.push(
        '$.result.packageShipLabelList: no shipping labels returned'
      );
    }

    if(
      readBack.status!=='SHIPLABEL_GENERATED' &&
      readBack.status!=='SHIPPED' &&
      readBack.status!=='DELIVERED'
    ){
      mismatches.push(
        '$.status: ship labels generated but shipment read-back status is '+
        JSON.stringify(readBack.status)
      );
    }

    return {
      result,
      ...verificationEvidence(
        readBack,
        mismatches
      )
    };
  }

  async batchInventory(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request(
      OPS.inventory,
      marketplaceId,
      {body}
    );

    return {
      result,
      verified:false,
      verificationStatus:'pending' as const,
      evidence:
        'External Fulfillment batchInventory can mix fetch/update requests and has no single authoritative read-back for the batch.'
    };
  }

  listReturns(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.client.request(
      OPS.returns,
      marketplaceId,
      {query}
    );
  }

  getReturn(
    marketplaceId:string,
    returnId:string
  ) {
    return this.client.request(
      {
        ...OPS.return,
        path:bind(
          OPS.return.path,
          {returnId}
        )
      },
      marketplaceId
    );
  }
}
