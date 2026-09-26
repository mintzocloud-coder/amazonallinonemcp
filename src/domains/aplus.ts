import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  recordAt,
  verificationEvidence
} from '../core/verification.js';

const op=(
  id:string,
  method:OperationDescriptor['method'],
  path:string,
  risk:OperationDescriptor['risk']='read'
):OperationDescriptor=>({
  id:`aplus.${id}.2020-11-01`,
  method,
  path,
  risk,
  defaultRatePerSecond:10,
  defaultBurst:10
});

export const SEARCH=op(
  'searchContentDocuments',
  'GET',
  '/aplus/2020-11-01/contentDocuments'
);
export const CREATE=op(
  'createContentDocument',
  'POST',
  '/aplus/2020-11-01/contentDocuments',
  'reversible-write'
);
export const GET=op(
  'getContentDocument',
  'GET',
  '/aplus/2020-11-01/contentDocuments/{key}'
);
export const UPDATE=op(
  'updateContentDocument',
  'POST',
  '/aplus/2020-11-01/contentDocuments/{key}',
  'reversible-write'
);
export const LIST_RELATIONS=op(
  'listContentDocumentAsinRelations',
  'GET',
  '/aplus/2020-11-01/contentDocuments/{key}/asins'
);
export const RELATIONS=op(
  'postContentDocumentAsinRelations',
  'POST',
  '/aplus/2020-11-01/contentDocuments/{key}/asins',
  'reversible-write'
);
export const APPROVE=op(
  'postContentDocumentApprovalSubmission',
  'POST',
  '/aplus/2020-11-01/contentDocuments/{key}/approvalSubmissions',
  'high-risk-write'
);
export const VALIDATE_ASINS=op(
  'validateContentAsinValidations',
  'POST',
  '/aplus/2020-11-01/contentAsinValidations'
);
export const LIST_PUBLISH_RECORDS=op(
  'listContentPublishRecords',
  'GET',
  '/aplus/2020-11-01/contentPublishRecords'
);
export const SUSPEND=op(
  'suspendContentDocumentSubmissions',
  'POST',
  '/aplus/2020-11-01/contentDocuments/{key}/suspendSubmissions',
  'reversible-write'
);

function contentDocumentFromRequest(
  body:unknown
):Record<string,unknown> {
  if(!body||typeof body!=='object')return {};
  const record=body as Record<string,unknown>;
  const document=record.contentDocument;
  return document&&typeof document==='object'&&!Array.isArray(document)
    ? document as Record<string,unknown>
    : {};
}

export class AplusService {
  constructor(private readonly client:AmazonClient) {}

  search(
    marketplaceId:string,
    pageToken?:string
  ) {
    return this.client.request(
      SEARCH,
      marketplaceId,
      {
        query:{
          marketplaceId,
          pageToken
        }
      }
    );
  }

  get(
    marketplaceId:string,
    key:string,
    includedDataSet='CONTENTS,METADATA'
  ) {
    return this.client.request(
      {
        ...GET,
        path:GET.path.replace(
          '{key}',
          encodeURIComponent(key)
        )
      },
      marketplaceId,
      {
        query:{
          marketplaceId,
          includedDataSet
        }
      }
    );
  }

  listAsins(
    marketplaceId:string,
    key:string,
    input:{
      includedDataSet?:string;
      asinSet?:string[];
      pageToken?:string;
    }={}
  ) {
    return this.client.request(
      {
        ...LIST_RELATIONS,
        path:LIST_RELATIONS.path.replace(
          '{key}',
          encodeURIComponent(key)
        )
      },
      marketplaceId,
      {
        query:{
          marketplaceId,
          includedDataSet:input.includedDataSet,
          asinSet:input.asinSet?.join(','),
          pageToken:input.pageToken
        }
      }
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

    const result=await this.client.request<{
      contentReferenceKey:string;
    }>(
      CREATE,
      marketplaceId,
      {
        query:{marketplaceId},
        body
      }
    );

    if(!result.contentReferenceKey){
      throw new Error(
        'A+ createContentDocument returned no contentReferenceKey'
      );
    }

    const readBack=await this.get(
      marketplaceId,
      result.contentReferenceKey
    );

    const actualDocument=recordAt(
      readBack,
      'contentRecord',
      'contentDocument'
    );
    const expectedDocument=contentDocumentFromRequest(body);

    const mismatches=[
      ...deepSubsetMismatches(
        recordAt(readBack,'contentRecord').contentReferenceKey,
        result.contentReferenceKey,
        '$.contentRecord.contentReferenceKey'
      ),
      ...deepSubsetMismatches(
        actualDocument,
        expectedDocument,
        '$.contentRecord.contentDocument'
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

  async update(
    marketplaceId:string,
    key:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'reversible-write',
      approved
    });

    const result=await this.client.request(
      {
        ...UPDATE,
        path:UPDATE.path.replace(
          '{key}',
          encodeURIComponent(key)
        )
      },
      marketplaceId,
      {
        query:{marketplaceId},
        body
      }
    );

    const readBack=await this.get(
      marketplaceId,
      key
    );

    const actualDocument=recordAt(
      readBack,
      'contentRecord',
      'contentDocument'
    );
    const expectedDocument=contentDocumentFromRequest(body);

    const mismatches=[
      ...deepSubsetMismatches(
        recordAt(readBack,'contentRecord').contentReferenceKey,
        key,
        '$.contentRecord.contentReferenceKey'
      ),
      ...deepSubsetMismatches(
        actualDocument,
        expectedDocument,
        '$.contentRecord.contentDocument'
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

  async setAsins(
    marketplaceId:string,
    key:string,
    asinSet:string[],
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'reversible-write',
      approved
    });

    const result=await this.client.request(
      {
        ...RELATIONS,
        path:RELATIONS.path.replace(
          '{key}',
          encodeURIComponent(key)
        )
      },
      marketplaceId,
      {
        query:{marketplaceId},
        body:{asinSet}
      }
    );

    const readBack=await this.listAsins(
      marketplaceId,
      key,
      {asinSet}
    ) as {
      asinMetadataSet?:Array<{asin?:string}>;
    };

    const actual=new Set(
      (readBack.asinMetadataSet??[])
        .map(item=>item.asin)
        .filter((asin):asin is string=>Boolean(asin))
    );

    const missing=asinSet.filter(
      asin=>!actual.has(asin)
    );

    return {
      result,
      ...verificationEvidence(
        readBack,
        missing.map(
          asin=>'$.asinMetadataSet: missing ASIN '+asin
        )
      )
    };
  }

  async submitApproval(
    marketplaceId:string,
    key:string,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request(
      {
        ...APPROVE,
        path:APPROVE.path.replace(
          '{key}',
          encodeURIComponent(key)
        )
      },
      marketplaceId,
      {
        query:{marketplaceId}
      }
    );

    const readBack=await this.get(
      marketplaceId,
      key,
      'METADATA'
    );

    const metadata=recordAt(
      readBack,
      'contentRecord',
      'contentMetadata'
    );

    const acceptedStatuses=new Set([
      'SUBMITTED',
      'APPROVED'
    ]);
    const status=
      typeof metadata.status==='string'
        ? metadata.status
        : undefined;

    const mismatches=
      status&&acceptedStatuses.has(status)
        ? []
        : [
            '$.contentRecord.contentMetadata.status: expected SUBMITTED or APPROVED, got '+
            JSON.stringify(status)
          ];

    return {
      result,
      ...verificationEvidence(
        readBack,
        mismatches
      )
    };
  }

  validateAsins(
    marketplaceId:string,
    asins:string[],
    includedDataSet?:string
  ) {
    return this.client.request(
      VALIDATE_ASINS,
      marketplaceId,
      {
        query:{
          marketplaceId,
          includedDataSet
        },
        body:{asins}
      }
    );
  }

  listPublishRecords(
    marketplaceId:string,
    pageToken?:string
  ) {
    return this.client.request(
      LIST_PUBLISH_RECORDS,
      marketplaceId,
      {
        query:{
          marketplaceId,
          pageToken
        }
      }
    );
  }

  async suspendContent(
    marketplaceId:string,
    key:string,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'reversible-write',
      approved
    });

    return this.client.request(
      {
        ...SUSPEND,
        path:SUSPEND.path.replace(
          '{key}',
          encodeURIComponent(key)
        )
      },
      marketplaceId,
      {
        query:{marketplaceId}
      }
    );
  }
}
