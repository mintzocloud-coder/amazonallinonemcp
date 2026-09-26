import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';

export const SLOTS:OperationDescriptor={
  id:'easyShip.listHandoverSlots.2022-03-23',
  method:'POST',
  path:'/easyShip/2022-03-23/timeSlot',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const GET:OperationDescriptor={
  id:'easyShip.getScheduledPackage.2022-03-23',
  method:'GET',
  path:'/easyShip/2022-03-23/package',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const CREATE:OperationDescriptor={
  id:'easyShip.createScheduledPackage.2022-03-23',
  method:'POST',
  path:'/easyShip/2022-03-23/package',
  risk:'high-risk-write',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const UPDATE:OperationDescriptor={
  id:'easyShip.updateScheduledPackages.2022-03-23',
  method:'PATCH',
  path:'/easyShip/2022-03-23/package',
  risk:'high-risk-write',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const BULK:OperationDescriptor={
  id:'easyShip.createScheduledPackageBulk.2022-03-23',
  method:'POST',
  path:'/easyShip/2022-03-23/packages/bulk',
  risk:'high-risk-write',
  defaultRatePerSecond:1,
  defaultBurst:5
};

interface ScheduledPackageId {
  amazonOrderId?:string;
  packageId?:string;
}

interface EasyShipPackage {
  scheduledPackageId?:ScheduledPackageId;
  packageTimeSlot?:unknown;
  packageIdentifier?:unknown;
  packageItems?:unknown;
  packageStatus?:string;
}

interface EasyShipPackages {
  packages?:EasyShipPackage[];
}

interface BulkResponse {
  scheduledPackages?:EasyShipPackage[];
  rejectedOrders?:Array<{
    amazonOrderId?:string;
    error?:unknown;
  }>;
  printableDocumentsUrl?:string;
}

function record(value:unknown):Record<string,unknown> {
  return value&&typeof value==='object'&&!Array.isArray(value)
    ? value as Record<string,unknown>
    : {};
}

function assertMarketplace(
  marketplaceId:string,
  body:unknown
):void {
  const bodyMarketplace=record(body).marketplaceId;
  if(
    typeof bodyMarketplace==='string' &&
    bodyMarketplace!==marketplaceId
  ){
    throw new Error(
      'Easy Ship body marketplaceId does not match authenticated tool marketplace scope'
    );
  }
}

function packageKey(
  value:ScheduledPackageId|undefined
):string|undefined {
  if(!value?.amazonOrderId)return undefined;
  return (
    value.amazonOrderId+
    '::'+
    (value.packageId??'')
  );
}

export class EasyShipService {
  constructor(private readonly client:AmazonClient) {}

  listHandoverSlots(
    marketplaceId:string,
    body:unknown
  ) {
    assertMarketplace(marketplaceId,body);
    return this.client.request(
      SLOTS,
      marketplaceId,
      {body}
    );
  }

  getScheduledPackage(
    marketplaceId:string,
    query:Record<
      string,
      string|number|boolean|undefined
    >
  ) {
    return this.client.request(
      GET,
      marketplaceId,
      {query}
    );
  }

  private getByOrder(
    marketplaceId:string,
    amazonOrderId:string
  ):Promise<EasyShipPackage> {
    return this.getScheduledPackage(
      marketplaceId,
      {
        amazonOrderId,
        marketplaceId
      }
    ) as Promise<EasyShipPackage>;
  }

  async createScheduledPackage(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    assertMarketplace(marketplaceId,body);
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const input=record(body);
    const amazonOrderId=input.amazonOrderId;
    if(
      typeof amazonOrderId!=='string' ||
      !amazonOrderId
    ){
      throw new Error(
        'Easy Ship createScheduledPackage requires amazonOrderId'
      );
    }

    const result=await this.client.request<EasyShipPackage>(
      CREATE,
      marketplaceId,
      {body}
    );

    const readBack=await this.getByOrder(
      marketplaceId,
      amazonOrderId
    );

    const expectedPackageDetails=
      record(input.packageDetails);

    const mismatches=[
      ...deepSubsetMismatches(
        result.scheduledPackageId?.amazonOrderId,
        amazonOrderId,
        '$.result.scheduledPackageId.amazonOrderId'
      ),
      ...deepSubsetMismatches(
        readBack.scheduledPackageId?.amazonOrderId,
        amazonOrderId,
        '$.readBack.scheduledPackageId.amazonOrderId'
      ),
      ...deepSubsetMismatches(
        readBack.packageTimeSlot,
        expectedPackageDetails.packageTimeSlot,
        '$.readBack.packageTimeSlot'
      ),
      ...deepSubsetMismatches(
        readBack.packageIdentifier,
        expectedPackageDetails.packageIdentifier,
        '$.readBack.packageIdentifier'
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

  async updateScheduledPackages(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    assertMarketplace(marketplaceId,body);
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const input=record(body);
    const updates=Array.isArray(
      input.updatePackageDetailsList
    )
      ? input.updatePackageDetailsList
      : [];

    if(!updates.length){
      throw new Error(
        'Easy Ship updateScheduledPackages requires updatePackageDetailsList'
      );
    }

    const result=await this.client.request<EasyShipPackages>(
      UPDATE,
      marketplaceId,
      {body}
    );

    const returned=result.packages??[];
    const mismatches:string[]=[];

    for(const update of updates){
      const expected=record(update);
      const expectedId=
        record(expected.scheduledPackageId) as ScheduledPackageId;
      const key=packageKey(expectedId);

      const actual=returned.find(
        item=>packageKey(
          item.scheduledPackageId
        )===key
      );

      if(!actual){
        mismatches.push(
          '$.result.packages: missing updated package '+
          JSON.stringify(key)
        );
        continue;
      }

      mismatches.push(
        ...deepSubsetMismatches(
          actual.packageTimeSlot,
          expected.packageTimeSlot,
          '$.result.packages['+
          JSON.stringify(key)+
          '].packageTimeSlot'
        )
      );
    }

    const uniqueOrders=[
      ...new Set(
        updates
          .map(update=>
            record(
              record(update).scheduledPackageId
            ).amazonOrderId
          )
          .filter(
            (id):id is string=>
              typeof id==='string'&&Boolean(id)
          )
      )
    ];

    const verificationLimit=Math.max(
      1,
      Math.min(
        25,
        Number(
          process.env.EASY_SHIP_READBACK_LIMIT||10
        )
      )
    );

    const readBack:Record<string,EasyShipPackage>={};

    for(
      const amazonOrderId of
      uniqueOrders.slice(0,verificationLimit)
    ){
      readBack[amazonOrderId]=
        await this.getByOrder(
          marketplaceId,
          amazonOrderId
        );
    }

    for(
      const update of
      updates.slice(0,verificationLimit)
    ){
      const expected=record(update);
      const expectedId=
        record(expected.scheduledPackageId);
      const amazonOrderId=
        expectedId.amazonOrderId;

      if(typeof amazonOrderId!=='string'){
        continue;
      }

      const actual=readBack[amazonOrderId];

      mismatches.push(
        ...deepSubsetMismatches(
          actual?.packageTimeSlot,
          expected.packageTimeSlot,
          '$.readBack['+
          JSON.stringify(amazonOrderId)+
          '].packageTimeSlot'
        )
      );
    }

    if(uniqueOrders.length>verificationLimit){
      mismatches.push(
        'Authoritative Easy Ship read-back was bounded to '+
        verificationLimit+
        ' orders; remaining '+
        (uniqueOrders.length-verificationLimit)+
        ' orders require follow-up verification'
      );
    }

    return {
      result,
      ...verificationEvidence(
        {
          packages:returned,
          readBack
        },
        mismatches
      )
    };
  }

  async createScheduledPackageBulk(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    assertMarketplace(marketplaceId,body);
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const input=record(body);
    const details=Array.isArray(
      input.orderScheduleDetailsList
    )
      ? input.orderScheduleDetailsList
      : [];

    if(!details.length){
      throw new Error(
        'Easy Ship bulk scheduling requires orderScheduleDetailsList'
      );
    }

    const result=await this.client.request<BulkResponse>(
      BULK,
      marketplaceId,
      {body}
    );

    const scheduledIds=new Set(
      (result.scheduledPackages??[])
        .map(
          item=>
            item.scheduledPackageId
              ?.amazonOrderId
        )
        .filter(
          (id):id is string=>Boolean(id)
        )
    );

    const rejectedIds=new Set(
      (result.rejectedOrders??[])
        .map(item=>item.amazonOrderId)
        .filter(
          (id):id is string=>Boolean(id)
        )
    );

    const mismatches:string[]=[];

    for(const detail of details){
      const amazonOrderId=
        record(detail).amazonOrderId;

      if(typeof amazonOrderId!=='string'){
        mismatches.push(
          '$.orderScheduleDetailsList: missing amazonOrderId'
        );
        continue;
      }

      if(
        !scheduledIds.has(amazonOrderId) &&
        !rejectedIds.has(amazonOrderId)
      ){
        mismatches.push(
          'Bulk Easy Ship response did not account for order '+
          amazonOrderId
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
}
