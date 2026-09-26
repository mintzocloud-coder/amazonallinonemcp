import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor, RiskLevel } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import { deepSubsetMismatches, pickDefined, verificationEvidence } from '../core/verification.js';

const BASE='/awd/2024-05-09';

function op(
  id:string,
  method:OperationDescriptor['method'],
  path:string,
  risk:RiskLevel='read'
):OperationDescriptor {
  return {
    id:`awd.${id}.2024-05-09`,
    method,
    path:`${BASE}${path}`,
    risk,
    defaultRatePerSecond:1,
    defaultBurst:2
  };
}

function bind(path:string,ids:Record<string,string>):string {
  let out=path;
  for(const [key,value] of Object.entries(ids)){
    out=out.replace(`{${key}}`,encodeURIComponent(value));
  }
  return out;
}

const OPS={
  createInbound:op('createInbound','POST','/inboundOrders','high-risk-write'),
  getInbound:op('getInbound','GET','/inboundOrders/{orderId}'),
  updateInbound:op('updateInbound','PUT','/inboundOrders/{orderId}','high-risk-write'),
  cancelInbound:op('cancelInbound','POST','/inboundOrders/{orderId}/cancellation','high-risk-write'),
  confirmInbound:op('confirmInbound','POST','/inboundOrders/{orderId}/confirmation','high-risk-write'),
  getInboundShipment:op('getInboundShipment','GET','/inboundShipments/{shipmentId}'),
  getLabels:op('getInboundShipmentLabels','GET','/inboundShipments/{shipmentId}/labels'),
  getLabelPageTypes:op('getLabelPageTypes','GET','/inboundShipments/{shipmentId}/labelPageTypes'),
  updateTransport:op('updateInboundShipmentTransportDetails','PUT','/inboundShipments/{shipmentId}/transport','high-risk-write'),
  checkEligibility:op('checkInboundEligibility','POST','/inboundEligibility'),
  listInboundShipments:op('listInboundShipments','GET','/inboundShipments'),
  listInventory:op('listInventory','GET','/inventory'),
  listOutbounds:op('listOutbounds','GET','/outboundOrders'),
  createOutbound:op('createOutbound','POST','/outboundOrders','high-risk-write'),
  getOutbound:op('getOutbound','GET','/outboundOrders/{orderId}'),
  updateOutbound:op('updateOutbound','PUT','/outboundOrders/{orderId}','high-risk-write'),
  confirmOutbound:op('confirmOutbound','POST','/outboundOrders/{orderId}/confirmation','high-risk-write'),
  listReplenishment:op('listReplenishmentOrders','GET','/replenishmentOrders'),
  createReplenishment:op('createReplenishmentOrder','POST','/replenishmentOrders','high-risk-write'),
  getReplenishment:op('getReplenishmentOrder','GET','/replenishmentOrders/{orderId}'),
  confirmReplenishment:op('confirmReplenishmentOrder','POST','/replenishmentOrders/{orderId}/confirmation','high-risk-write')
} as const;

export class AwdService {
  constructor(private readonly client:AmazonClient) {}

  private async verifyInbound(
    marketplaceId:string,
    orderId:string,
    expected:unknown={},
    expectedStatus?:string
  ) {
    const readBack=await this.getInbound(marketplaceId,orderId) as Record<string,unknown>;
    const mismatches=[
      ...deepSubsetMismatches(readBack.orderId,orderId,'$.orderId'),
      ...deepSubsetMismatches(
        readBack,
        pickDefined(expected,[
          'externalReferenceId',
          'originAddress',
          'packagesToInbound',
          'preferences'
        ]),
        '

  private call<T=unknown>(
    operation:OperationDescriptor,
    marketplaceId:string,
    input:{
      ids?:Record<string,string>;
      query?:Record<string,string|number|boolean|undefined>;
      body?:unknown;
      approved?:boolean;
    }={}
  ):Promise<T> {
    assertExecutionAllowed({
      risk:operation.risk,
      approved:input.approved,
      dryRun:operation.risk==='read'
    });
    return this.client.request<T>(
      {...operation,path:bind(operation.path,input.ids??{})},
      marketplaceId,
      {query:input.query,body:input.body}
    );
  }

  listInventory(
    marketplaceId:string,
    input:{
      sku?:string;
      sortOrder?:'ASCENDING'|'DESCENDING';
      details?:'SHOW'|'HIDE';
      nextToken?:string;
      maxResults?:number;
    }={}
  ) {
    return this.call(OPS.listInventory,marketplaceId,{query:input});
  }

  checkInboundEligibility(marketplaceId:string,body:unknown) {
    return this.call(OPS.checkEligibility,marketplaceId,{body});
  }

  async createInbound(marketplaceId:string,body:unknown,approved=false) {
    const result=await this.call<{orderId:string}>(
      OPS.createInbound,
      marketplaceId,
      {body,approved}
    );
    if(!result.orderId)throw new Error('AWD createInbound returned no orderId');
    return {
      result,
      ...await this.verifyInbound(marketplaceId,result.orderId,body,'DRAFT')
    };
  }

  getInbound(marketplaceId:string,orderId:string) {
    return this.call(OPS.getInbound,marketplaceId,{ids:{orderId}});
  }

  async updateInbound(
    marketplaceId:string,
    orderId:string,
    body:unknown,
    approved=false
  ) {
    const result=await this.call(OPS.updateInbound,marketplaceId,{
      ids:{orderId},body,approved
    });
    return {
      result,
      ...await this.verifyInbound(marketplaceId,orderId,body)
    };
  }

  async cancelInbound(marketplaceId:string,orderId:string,approved=false) {
    const result=await this.call(OPS.cancelInbound,marketplaceId,{
      ids:{orderId},body:{},approved
    });
    return {
      result,
      ...await this.verifyInbound(marketplaceId,orderId,{},'CANCELLED')
    };
  }

  async confirmInbound(marketplaceId:string,orderId:string,approved=false) {
    const result=await this.call(OPS.confirmInbound,marketplaceId,{
      ids:{orderId},body:{},approved
    });
    return {
      result,
      ...await this.verifyInbound(marketplaceId,orderId,{},'CONFIRMED')
    };
  }

  listInboundShipments(
    marketplaceId:string,
    input:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listInboundShipments,marketplaceId,{query:input});
  }

  getInboundShipment(marketplaceId:string,shipmentId:string) {
    return this.call(OPS.getInboundShipment,marketplaceId,{ids:{shipmentId}});
  }

  getInboundShipmentLabels(
    marketplaceId:string,
    shipmentId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.getLabels,marketplaceId,{
      ids:{shipmentId},query
    });
  }

  getLabelPageTypes(marketplaceId:string,shipmentId:string) {
    return this.call(OPS.getLabelPageTypes,marketplaceId,{ids:{shipmentId}});
  }

  updateInboundShipmentTransport(
    marketplaceId:string,
    shipmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.updateTransport,marketplaceId,{
      ids:{shipmentId},body,approved
    });
  }

  listOutbounds(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listOutbounds,marketplaceId,{query});
  }

  async createOutbound(marketplaceId:string,body:unknown,approved=false) {
    const result=await this.call<{orderId:string}>(
      OPS.createOutbound,
      marketplaceId,
      {body,approved}
    );
    if(!result.orderId)throw new Error('AWD createOutbound returned no orderId');
    return {
      result,
      ...await this.verifyOutbound(marketplaceId,result.orderId,body,'DRAFT')
    };
  }

  getOutbound(marketplaceId:string,orderId:string) {
    return this.call(OPS.getOutbound,marketplaceId,{ids:{orderId}});
  }

  async updateOutbound(
    marketplaceId:string,
    orderId:string,
    body:unknown,
    approved=false
  ) {
    const result=await this.call<{orderId?:string}>(
      OPS.updateOutbound,
      marketplaceId,
      {ids:{orderId},body,approved}
    );
    return {
      result,
      ...await this.verifyOutbound(marketplaceId,orderId,body)
    };
  }

  async confirmOutbound(marketplaceId:string,orderId:string,approved=false) {
    const result=await this.call(OPS.confirmOutbound,marketplaceId,{
      ids:{orderId},body:{},approved
    });
    return {
      result,
      ...await this.verifyOutbound(marketplaceId,orderId,{},'CONFIRMED')
    };
  }

  listReplenishmentOrders(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listReplenishment,marketplaceId,{query});
  }

  async createReplenishmentOrder(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    const result=await this.call<{orderId:string}>(
      OPS.createReplenishment,
      marketplaceId,
      {body,approved}
    );
    if(!result.orderId){
      throw new Error('AWD createReplenishmentOrder returned no orderId');
    }
    return {
      result,
      ...await this.verifyReplenishment(
        marketplaceId,
        result.orderId,
        body,
        'CREATED'
      )
    };
  }

  getReplenishmentOrder(marketplaceId:string,orderId:string) {
    return this.call(OPS.getReplenishment,marketplaceId,{ids:{orderId}});
  }

  async confirmReplenishmentOrder(
    marketplaceId:string,
    orderId:string,
    approved=false
  ) {
    const result=await this.call(OPS.confirmReplenishment,marketplaceId,{
      ids:{orderId},body:{},approved
    });
    return {
      result,
      ...await this.verifyReplenishment(
        marketplaceId,
        orderId,
        {},
        'CONFIRMED'
      )
    };
  }
}

      )
    ];
    if(expectedStatus&&readBack.orderStatus!==expectedStatus){
      mismatches.push(
        '$.orderStatus: expected '+JSON.stringify(expectedStatus)+
        ', got '+JSON.stringify(readBack.orderStatus)
      );
    }
    return verificationEvidence(readBack,mismatches);
  }

  private async verifyOutbound(
    marketplaceId:string,
    orderId:string,
    expected:unknown={},
    expectedStatus?:string
  ) {
    const readBack=await this.getOutbound(marketplaceId,orderId) as Record<string,unknown>;
    const mismatches=[
      ...deepSubsetMismatches(readBack.orderId,orderId,'$.orderId'),
      ...deepSubsetMismatches(
        readBack,
        pickDefined(expected,[
          'orderPreferences',
          'packagesToOutbound',
          'productsToOutbound'
        ]),
        '

  private call(
    operation:OperationDescriptor,
    marketplaceId:string,
    input:{
      ids?:Record<string,string>;
      query?:Record<string,string|number|boolean|undefined>;
      body?:unknown;
      approved?:boolean;
    }={}
  ) {
    assertExecutionAllowed({
      risk:operation.risk,
      approved:input.approved,
      dryRun:operation.risk==='read'
    });
    return this.client.request(
      {...operation,path:bind(operation.path,input.ids??{})},
      marketplaceId,
      {query:input.query,body:input.body}
    );
  }

  listInventory(
    marketplaceId:string,
    input:{
      sku?:string;
      sortOrder?:'ASCENDING'|'DESCENDING';
      details?:'SHOW'|'HIDE';
      nextToken?:string;
      maxResults?:number;
    }={}
  ) {
    return this.call(OPS.listInventory,marketplaceId,{query:input});
  }

  checkInboundEligibility(marketplaceId:string,body:unknown) {
    return this.call(OPS.checkEligibility,marketplaceId,{body});
  }

  createInbound(marketplaceId:string,body:unknown,approved=false) {
    return this.call(OPS.createInbound,marketplaceId,{body,approved});
  }

  getInbound(marketplaceId:string,orderId:string) {
    return this.call(OPS.getInbound,marketplaceId,{ids:{orderId}});
  }

  updateInbound(
    marketplaceId:string,
    orderId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.updateInbound,marketplaceId,{
      ids:{orderId},body,approved
    });
  }

  cancelInbound(marketplaceId:string,orderId:string,approved=false) {
    return this.call(OPS.cancelInbound,marketplaceId,{
      ids:{orderId},body:{},approved
    });
  }

  confirmInbound(marketplaceId:string,orderId:string,approved=false) {
    return this.call(OPS.confirmInbound,marketplaceId,{
      ids:{orderId},body:{},approved
    });
  }

  listInboundShipments(
    marketplaceId:string,
    input:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listInboundShipments,marketplaceId,{query:input});
  }

  getInboundShipment(marketplaceId:string,shipmentId:string) {
    return this.call(OPS.getInboundShipment,marketplaceId,{ids:{shipmentId}});
  }

  getInboundShipmentLabels(
    marketplaceId:string,
    shipmentId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.getLabels,marketplaceId,{
      ids:{shipmentId},query
    });
  }

  getLabelPageTypes(marketplaceId:string,shipmentId:string) {
    return this.call(OPS.getLabelPageTypes,marketplaceId,{ids:{shipmentId}});
  }

  updateInboundShipmentTransport(
    marketplaceId:string,
    shipmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.updateTransport,marketplaceId,{
      ids:{shipmentId},body,approved
    });
  }

  listOutbounds(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listOutbounds,marketplaceId,{query});
  }

  createOutbound(marketplaceId:string,body:unknown,approved=false) {
    return this.call(OPS.createOutbound,marketplaceId,{body,approved});
  }

  getOutbound(marketplaceId:string,orderId:string) {
    return this.call(OPS.getOutbound,marketplaceId,{ids:{orderId}});
  }

  updateOutbound(
    marketplaceId:string,
    orderId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.updateOutbound,marketplaceId,{
      ids:{orderId},body,approved
    });
  }

  confirmOutbound(marketplaceId:string,orderId:string,approved=false) {
    return this.call(OPS.confirmOutbound,marketplaceId,{
      ids:{orderId},body:{},approved
    });
  }

  listReplenishmentOrders(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listReplenishment,marketplaceId,{query});
  }

  createReplenishmentOrder(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.createReplenishment,marketplaceId,{body,approved});
  }

  getReplenishmentOrder(marketplaceId:string,orderId:string) {
    return this.call(OPS.getReplenishment,marketplaceId,{ids:{orderId}});
  }

  confirmReplenishmentOrder(
    marketplaceId:string,
    orderId:string,
    approved=false
  ) {
    return this.call(OPS.confirmReplenishment,marketplaceId,{
      ids:{orderId},body:{},approved
    });
  }
}

      )
    ];
    if(expectedStatus&&readBack.orderStatus!==expectedStatus){
      mismatches.push(
        '$.orderStatus: expected '+JSON.stringify(expectedStatus)+
        ', got '+JSON.stringify(readBack.orderStatus)
      );
    }
    return verificationEvidence(readBack,mismatches);
  }

  private async verifyReplenishment(
    marketplaceId:string,
    orderId:string,
    expected:unknown={},
    expectedStatus?:string
  ) {
    const readBack=await this.getReplenishmentOrder(
      marketplaceId,
      orderId
    ) as Record<string,unknown>;
    const mismatches=[
      ...deepSubsetMismatches(readBack.orderId,orderId,'$.orderId'),
      ...deepSubsetMismatches(
        readBack,
        pickDefined(expected,['products','preferences']),
        '

  private call(
    operation:OperationDescriptor,
    marketplaceId:string,
    input:{
      ids?:Record<string,string>;
      query?:Record<string,string|number|boolean|undefined>;
      body?:unknown;
      approved?:boolean;
    }={}
  ) {
    assertExecutionAllowed({
      risk:operation.risk,
      approved:input.approved,
      dryRun:operation.risk==='read'
    });
    return this.client.request(
      {...operation,path:bind(operation.path,input.ids??{})},
      marketplaceId,
      {query:input.query,body:input.body}
    );
  }

  listInventory(
    marketplaceId:string,
    input:{
      sku?:string;
      sortOrder?:'ASCENDING'|'DESCENDING';
      details?:'SHOW'|'HIDE';
      nextToken?:string;
      maxResults?:number;
    }={}
  ) {
    return this.call(OPS.listInventory,marketplaceId,{query:input});
  }

  checkInboundEligibility(marketplaceId:string,body:unknown) {
    return this.call(OPS.checkEligibility,marketplaceId,{body});
  }

  createInbound(marketplaceId:string,body:unknown,approved=false) {
    return this.call(OPS.createInbound,marketplaceId,{body,approved});
  }

  getInbound(marketplaceId:string,orderId:string) {
    return this.call(OPS.getInbound,marketplaceId,{ids:{orderId}});
  }

  updateInbound(
    marketplaceId:string,
    orderId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.updateInbound,marketplaceId,{
      ids:{orderId},body,approved
    });
  }

  cancelInbound(marketplaceId:string,orderId:string,approved=false) {
    return this.call(OPS.cancelInbound,marketplaceId,{
      ids:{orderId},body:{},approved
    });
  }

  confirmInbound(marketplaceId:string,orderId:string,approved=false) {
    return this.call(OPS.confirmInbound,marketplaceId,{
      ids:{orderId},body:{},approved
    });
  }

  listInboundShipments(
    marketplaceId:string,
    input:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listInboundShipments,marketplaceId,{query:input});
  }

  getInboundShipment(marketplaceId:string,shipmentId:string) {
    return this.call(OPS.getInboundShipment,marketplaceId,{ids:{shipmentId}});
  }

  getInboundShipmentLabels(
    marketplaceId:string,
    shipmentId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.getLabels,marketplaceId,{
      ids:{shipmentId},query
    });
  }

  getLabelPageTypes(marketplaceId:string,shipmentId:string) {
    return this.call(OPS.getLabelPageTypes,marketplaceId,{ids:{shipmentId}});
  }

  updateInboundShipmentTransport(
    marketplaceId:string,
    shipmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.updateTransport,marketplaceId,{
      ids:{shipmentId},body,approved
    });
  }

  listOutbounds(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listOutbounds,marketplaceId,{query});
  }

  createOutbound(marketplaceId:string,body:unknown,approved=false) {
    return this.call(OPS.createOutbound,marketplaceId,{body,approved});
  }

  getOutbound(marketplaceId:string,orderId:string) {
    return this.call(OPS.getOutbound,marketplaceId,{ids:{orderId}});
  }

  updateOutbound(
    marketplaceId:string,
    orderId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.updateOutbound,marketplaceId,{
      ids:{orderId},body,approved
    });
  }

  confirmOutbound(marketplaceId:string,orderId:string,approved=false) {
    return this.call(OPS.confirmOutbound,marketplaceId,{
      ids:{orderId},body:{},approved
    });
  }

  listReplenishmentOrders(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listReplenishment,marketplaceId,{query});
  }

  createReplenishmentOrder(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.createReplenishment,marketplaceId,{body,approved});
  }

  getReplenishmentOrder(marketplaceId:string,orderId:string) {
    return this.call(OPS.getReplenishment,marketplaceId,{ids:{orderId}});
  }

  confirmReplenishmentOrder(
    marketplaceId:string,
    orderId:string,
    approved=false
  ) {
    return this.call(OPS.confirmReplenishment,marketplaceId,{
      ids:{orderId},body:{},approved
    });
  }
}

      )
    ];
    if(expectedStatus&&readBack.status!==expectedStatus){
      mismatches.push(
        '$.status: expected '+JSON.stringify(expectedStatus)+
        ', got '+JSON.stringify(readBack.status)
      );
    }
    return verificationEvidence(readBack,mismatches);
  }

  private call(
    operation:OperationDescriptor,
    marketplaceId:string,
    input:{
      ids?:Record<string,string>;
      query?:Record<string,string|number|boolean|undefined>;
      body?:unknown;
      approved?:boolean;
    }={}
  ) {
    assertExecutionAllowed({
      risk:operation.risk,
      approved:input.approved,
      dryRun:operation.risk==='read'
    });
    return this.client.request(
      {...operation,path:bind(operation.path,input.ids??{})},
      marketplaceId,
      {query:input.query,body:input.body}
    );
  }

  listInventory(
    marketplaceId:string,
    input:{
      sku?:string;
      sortOrder?:'ASCENDING'|'DESCENDING';
      details?:'SHOW'|'HIDE';
      nextToken?:string;
      maxResults?:number;
    }={}
  ) {
    return this.call(OPS.listInventory,marketplaceId,{query:input});
  }

  checkInboundEligibility(marketplaceId:string,body:unknown) {
    return this.call(OPS.checkEligibility,marketplaceId,{body});
  }

  createInbound(marketplaceId:string,body:unknown,approved=false) {
    return this.call(OPS.createInbound,marketplaceId,{body,approved});
  }

  getInbound(marketplaceId:string,orderId:string) {
    return this.call(OPS.getInbound,marketplaceId,{ids:{orderId}});
  }

  updateInbound(
    marketplaceId:string,
    orderId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.updateInbound,marketplaceId,{
      ids:{orderId},body,approved
    });
  }

  cancelInbound(marketplaceId:string,orderId:string,approved=false) {
    return this.call(OPS.cancelInbound,marketplaceId,{
      ids:{orderId},body:{},approved
    });
  }

  confirmInbound(marketplaceId:string,orderId:string,approved=false) {
    return this.call(OPS.confirmInbound,marketplaceId,{
      ids:{orderId},body:{},approved
    });
  }

  listInboundShipments(
    marketplaceId:string,
    input:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listInboundShipments,marketplaceId,{query:input});
  }

  getInboundShipment(marketplaceId:string,shipmentId:string) {
    return this.call(OPS.getInboundShipment,marketplaceId,{ids:{shipmentId}});
  }

  getInboundShipmentLabels(
    marketplaceId:string,
    shipmentId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.getLabels,marketplaceId,{
      ids:{shipmentId},query
    });
  }

  getLabelPageTypes(marketplaceId:string,shipmentId:string) {
    return this.call(OPS.getLabelPageTypes,marketplaceId,{ids:{shipmentId}});
  }

  updateInboundShipmentTransport(
    marketplaceId:string,
    shipmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.updateTransport,marketplaceId,{
      ids:{shipmentId},body,approved
    });
  }

  listOutbounds(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listOutbounds,marketplaceId,{query});
  }

  createOutbound(marketplaceId:string,body:unknown,approved=false) {
    return this.call(OPS.createOutbound,marketplaceId,{body,approved});
  }

  getOutbound(marketplaceId:string,orderId:string) {
    return this.call(OPS.getOutbound,marketplaceId,{ids:{orderId}});
  }

  updateOutbound(
    marketplaceId:string,
    orderId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.updateOutbound,marketplaceId,{
      ids:{orderId},body,approved
    });
  }

  confirmOutbound(marketplaceId:string,orderId:string,approved=false) {
    return this.call(OPS.confirmOutbound,marketplaceId,{
      ids:{orderId},body:{},approved
    });
  }

  listReplenishmentOrders(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listReplenishment,marketplaceId,{query});
  }

  createReplenishmentOrder(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.createReplenishment,marketplaceId,{body,approved});
  }

  getReplenishmentOrder(marketplaceId:string,orderId:string) {
    return this.call(OPS.getReplenishment,marketplaceId,{ids:{orderId}});
  }

  confirmReplenishmentOrder(
    marketplaceId:string,
    orderId:string,
    approved=false
  ) {
    return this.call(OPS.confirmReplenishment,marketplaceId,{
      ids:{orderId},body:{},approved
    });
  }
}
