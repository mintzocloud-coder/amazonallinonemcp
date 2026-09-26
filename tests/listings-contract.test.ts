import { describe, expect, it, vi } from 'vitest';
import { ListingsService } from '../src/domains/listings.js';

describe('Listings Items contract',()=>{
  it('uses patches array and defaults to validation preview',async()=>{
    const request=vi.fn().mockResolvedValue({status:'ACCEPTED'});
    const client={request} as any;
    const service=new ListingsService(client,'SELLER1');
    await service.patch('ATVPDKIKX0DER','SKU-1',{
      productType:'PRODUCT',
      patches:[{op:'replace',path:'/attributes/item_name',value:[{value:'Name'}]}]
    });
    const [operation,marketplace,init]=request.mock.calls[0];
    expect(operation.method).toBe('PATCH');
    expect(marketplace).toBe('ATVPDKIKX0DER');
    expect(init.query.mode).toBe('VALIDATION_PREVIEW');
    expect(init.body.patches).toHaveLength(1);
    expect(init.body.attributes).toBeUndefined();
  });

  it('blocks a real patch without approval',async()=>{
    const service=new ListingsService({request:vi.fn()} as any,'SELLER1');
    await expect(service.patch('ATVPDKIKX0DER','SKU-1',{
      productType:'PRODUCT',
      patches:[{op:'delete',path:'/attributes/item_name'}],
      validationPreview:false
    })).rejects.toThrow();
  });
});
