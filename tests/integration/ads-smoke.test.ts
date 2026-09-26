import { describe, expect, it } from 'vitest';
import { createAdsRuntimeForSession } from '../../src/ads/runtime.js';
import type { AdsRegion, AdsSession } from '../../src/ads/context.js';

const enabled=process.env.RUN_AMAZON_ADS_INTEGRATION_TESTS==='1';

function required(name:string):string {
  const value=process.env[name];
  if(!value)throw new Error(name+' is required');
  return value;
}

function runtime() {
  const clientId=process.env.ADS_LWA_CLIENT_ID||process.env.LWA_CLIENT_ID;
  const clientSecret=
    process.env.ADS_LWA_CLIENT_SECRET||process.env.LWA_CLIENT_SECRET;
  if(!clientId||!clientSecret){
    throw new Error(
      'ADS_LWA_CLIENT_ID/ADS_LWA_CLIENT_SECRET or LWA credentials are required'
    );
  }

  const rawRegion=process.env.ADS_REGION||process.env.ADS_DEFAULT_REGION||'na';
  if(!['na','eu','fe'].includes(rawRegion)){
    throw new Error('ADS_REGION must be na, eu or fe');
  }
  const region=rawRegion as AdsRegion;
  const profileId=required('ADS_PROFILE_ID');
  const countryCode=process.env.ADS_COUNTRY_CODE||'US';

  const session:AdsSession={
    sellerId:process.env.SELLER_ID||'integration-seller',
    refreshToken:required('ADS_REFRESH_TOKEN'),
    region,
    profiles:[{
      profileId,
      countryCode
    }],
    selectedProfileId:profileId,
    linkedAt:new Date().toISOString()
  };

  return {
    profileId,
    runtime:createAdsRuntimeForSession(session,{clientId,clientSecret})
  };
}

describe.skipIf(!enabled)('Amazon Ads integration smoke',()=>{
  it('authenticates and discovers advertiser profiles',async()=>{
    const {profileId,runtime:ads}=runtime();
    const profiles=await ads.client.listProfiles<Array<{
      profileId:number|string;
    }>>();

    expect(Array.isArray(profiles)).toBe(true);
    expect(
      profiles.some(profile=>String(profile.profileId)===profileId)
    ).toBe(true);
  });

  it('can perform a safe Sponsored Products campaign read',async()=>{
    const {profileId,runtime:ads}=runtime();
    const campaigns=await ads.sponsoredProducts.listCampaigns(
      profileId,
      {pageSize:10,startIndex:0}
    );

    expect(campaigns).toBeTruthy();
  });

  it('can perform a safe Sponsored Display campaign read when enabled',async()=>{
    if(process.env.RUN_AMAZON_SD_INTEGRATION_TESTS!=='1')return;
    const {profileId,runtime:ads}=runtime();
    const campaigns=await ads.sponsoredDisplay.listCampaigns(profileId);

    expect(Array.isArray(campaigns)).toBe(true);
  });
});
