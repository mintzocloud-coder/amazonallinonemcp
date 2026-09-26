import { z } from 'zod';

const decoratorType=z.enum([
  'LIST_ITEM',
  'LIST_ORDERED',
  'LIST_UNORDERED',
  'STYLE_BOLD',
  'STYLE_ITALIC',
  'STYLE_LINEBREAK',
  'STYLE_PARAGRAPH',
  'STYLE_UNDERLINE'
]);

const decorator=z.object({
  type:decoratorType.optional(),
  offset:z.number().int().min(0).max(10000).optional(),
  length:z.number().int().min(0).max(10000).optional(),
  depth:z.number().int().min(0).max(100).optional()
}).strict();

const textComponent=z.object({
  value:z.string().min(1).max(10000),
  decoratorSet:z.array(decorator).optional()
}).strict();

const paragraphComponent=z.object({
  textList:z.array(textComponent).min(1).max(100)
}).strict();

const integerWithUnits=z.object({
  value:z.number().int(),
  units:z.string().min(1)
}).strict();

const imageDimensions=z.object({
  width:integerWithUnits,
  height:integerWithUnits
}).strict();

const imageOffsets=z.object({
  x:integerWithUnits,
  y:integerWithUnits
}).strict();

const imageComponent=z.object({
  uploadDestinationId:z.string().min(1),
  imageCropSpecification:z.object({
    size:imageDimensions,
    offset:imageOffsets.optional()
  }).strict(),
  altText:z.string().min(1).max(100)
}).strict();

const standardImageTextBlock=z.object({
  image:imageComponent.optional(),
  headline:textComponent.optional(),
  body:paragraphComponent.optional()
}).strict();

const textItem=z.object({
  position:z.number().int().min(1).max(100),
  text:textComponent
}).strict();

const standardTextListBlock=z.object({
  textList:z.array(textItem).max(8)
}).strict();

const standardTextBlock=z.object({
  headline:textComponent.optional(),
  body:paragraphComponent.optional()
}).strict();

const standardHeaderTextListBlock=z.object({
  headline:textComponent.optional(),
  block:standardTextListBlock.optional()
}).strict();

const standardImageCaptionBlock=z.object({
  image:imageComponent.optional(),
  caption:textComponent.optional()
}).strict();

const plainTextItem=z.object({
  position:z.number().int().min(1).max(100),
  value:z.string().min(1).max(250)
}).strict();

const standardComparisonProductBlock=z.object({
  position:z.number().int().min(1).max(6),
  image:imageComponent.optional(),
  title:z.string().min(1).max(80).optional(),
  asin:z.string().min(10).optional(),
  highlight:z.boolean().optional(),
  metrics:z.array(plainTextItem).max(10).optional()
}).strict();

const standardImageTextCaptionBlock=z.object({
  block:standardImageTextBlock.optional(),
  caption:textComponent.optional()
}).strict();

const standardTextPairBlock=z.object({
  label:textComponent.optional(),
  description:textComponent.optional()
}).strict();

const standardCompanyLogo=z.object({
  companyLogo:imageComponent
}).strict();

const standardComparisonTable=z.object({
  productColumns:z.array(
    standardComparisonProductBlock
  ).max(6).optional(),
  metricRowLabels:z.array(
    plainTextItem
  ).max(10).optional()
}).strict();

const standardFourImageText=z.object({
  headline:textComponent.optional(),
  block1:standardImageTextBlock.optional(),
  block2:standardImageTextBlock.optional(),
  block3:standardImageTextBlock.optional(),
  block4:standardImageTextBlock.optional()
}).strict();

const standardFourImageTextQuadrant=z.object({
  block1:standardImageTextBlock,
  block2:standardImageTextBlock,
  block3:standardImageTextBlock,
  block4:standardImageTextBlock
}).strict();

const standardHeaderImageText=z.object({
  headline:textComponent.optional(),
  block:standardImageTextBlock.optional()
}).strict();

const standardImageSidebar=z.object({
  headline:textComponent.optional(),
  imageCaptionBlock:standardImageCaptionBlock.optional(),
  descriptionTextBlock:standardTextBlock.optional(),
  descriptionListBlock:standardTextListBlock.optional(),
  sidebarImageTextBlock:standardImageTextBlock.optional(),
  sidebarListBlock:standardTextListBlock.optional()
}).strict();

const standardImageTextOverlay=z.object({
  overlayColorType:z.enum(['DARK','LIGHT']),
  block:standardImageTextBlock.optional()
}).strict();

const standardMultipleImageText=z.object({
  blocks:z.array(
    standardImageTextCaptionBlock
  ).optional()
}).strict();

const standardProductDescription=z.object({
  body:paragraphComponent
}).strict();

const standardSingleImageHighlights=z.object({
  image:imageComponent.optional(),
  headline:textComponent.optional(),
  textBlock1:standardTextBlock.optional(),
  textBlock2:standardTextBlock.optional(),
  textBlock3:standardTextBlock.optional(),
  bulletedListBlock:standardHeaderTextListBlock.optional()
}).strict();

const standardSingleImageSpecsDetail=z.object({
  headline:textComponent.optional(),
  image:imageComponent.optional(),
  descriptionHeadline:textComponent.optional(),
  descriptionBlock1:standardTextBlock.optional(),
  descriptionBlock2:standardTextBlock.optional(),
  specificationHeadline:textComponent.optional(),
  specificationListBlock:standardHeaderTextListBlock.optional(),
  specificationTextBlock:standardTextBlock.optional()
}).strict();

const standardSingleSideImage=z.object({
  imagePositionType:z.enum(['LEFT','RIGHT']),
  block:standardImageTextBlock.optional()
}).strict();

const standardTechSpecs=z.object({
  headline:textComponent.optional(),
  specificationList:z.array(
    standardTextPairBlock
  ).min(4).max(16),
  tableCount:z.number().int().min(1).max(2).optional()
}).strict();

const standardText=z.object({
  headline:textComponent.optional(),
  body:paragraphComponent
}).strict();

const standardThreeImageText=z.object({
  headline:textComponent.optional(),
  block1:standardImageTextBlock.optional(),
  block2:standardImageTextBlock.optional(),
  block3:standardImageTextBlock.optional()
}).strict();

const moduleType=z.enum([
  'STANDARD_COMPANY_LOGO',
  'STANDARD_COMPARISON_TABLE',
  'STANDARD_FOUR_IMAGE_TEXT',
  'STANDARD_FOUR_IMAGE_TEXT_QUADRANT',
  'STANDARD_HEADER_IMAGE_TEXT',
  'STANDARD_IMAGE_SIDEBAR',
  'STANDARD_IMAGE_TEXT_OVERLAY',
  'STANDARD_MULTIPLE_IMAGE_TEXT',
  'STANDARD_PRODUCT_DESCRIPTION',
  'STANDARD_SINGLE_IMAGE_HIGHLIGHTS',
  'STANDARD_SINGLE_IMAGE_SPECS_DETAIL',
  'STANDARD_SINGLE_SIDE_IMAGE',
  'STANDARD_TECH_SPECS',
  'STANDARD_TEXT',
  'STANDARD_THREE_IMAGE_TEXT'
]);

const fieldByType={
  STANDARD_COMPANY_LOGO:'standardCompanyLogo',
  STANDARD_COMPARISON_TABLE:'standardComparisonTable',
  STANDARD_FOUR_IMAGE_TEXT:'standardFourImageText',
  STANDARD_FOUR_IMAGE_TEXT_QUADRANT:'standardFourImageTextQuadrant',
  STANDARD_HEADER_IMAGE_TEXT:'standardHeaderImageText',
  STANDARD_IMAGE_SIDEBAR:'standardImageSidebar',
  STANDARD_IMAGE_TEXT_OVERLAY:'standardImageTextOverlay',
  STANDARD_MULTIPLE_IMAGE_TEXT:'standardMultipleImageText',
  STANDARD_PRODUCT_DESCRIPTION:'standardProductDescription',
  STANDARD_SINGLE_IMAGE_HIGHLIGHTS:'standardSingleImageHighlights',
  STANDARD_SINGLE_IMAGE_SPECS_DETAIL:'standardSingleImageSpecsDetail',
  STANDARD_SINGLE_SIDE_IMAGE:'standardSingleSideImage',
  STANDARD_TECH_SPECS:'standardTechSpecs',
  STANDARD_TEXT:'standardText',
  STANDARD_THREE_IMAGE_TEXT:'standardThreeImageText'
} as const;

const contentModule=z.object({
  contentModuleType:moduleType,
  standardCompanyLogo:standardCompanyLogo.optional(),
  standardComparisonTable:standardComparisonTable.optional(),
  standardFourImageText:standardFourImageText.optional(),
  standardFourImageTextQuadrant:
    standardFourImageTextQuadrant.optional(),
  standardHeaderImageText:standardHeaderImageText.optional(),
  standardImageSidebar:standardImageSidebar.optional(),
  standardImageTextOverlay:standardImageTextOverlay.optional(),
  standardMultipleImageText:standardMultipleImageText.optional(),
  standardProductDescription:
    standardProductDescription.optional(),
  standardSingleImageHighlights:
    standardSingleImageHighlights.optional(),
  standardSingleImageSpecsDetail:
    standardSingleImageSpecsDetail.optional(),
  standardSingleSideImage:standardSingleSideImage.optional(),
  standardTechSpecs:standardTechSpecs.optional(),
  standardText:standardText.optional(),
  standardThreeImageText:standardThreeImageText.optional()
}).strict().superRefine((value,ctx)=>{
  const expectedField=
    fieldByType[value.contentModuleType];

  if(value[expectedField]===undefined){
    ctx.addIssue({
      code:z.ZodIssueCode.custom,
      path:[expectedField],
      message:
        value.contentModuleType+
        ' requires '+expectedField
    });
  }

  for(const field of Object.values(fieldByType)){
    if(
      field!==expectedField &&
      value[field]!==undefined
    ){
      ctx.addIssue({
        code:z.ZodIssueCode.custom,
        path:[field],
        message:
          'Module payload does not match contentModuleType '+
          value.contentModuleType
      });
    }
  }
});

export const aplusContentDocumentBodySchema=z.object({
  contentDocument:z.object({
    name:z.string().min(1).max(100),
    contentType:z.enum(['EBC','EMC']),
    contentSubType:z.string().min(1).optional(),
    locale:z.string().regex(
      /^[a-z]{2,}-[A-Z0-9]{2,}$/
    ),
    contentModuleList:z.array(
      contentModule
    ).min(1).max(100)
  }).strict()
}).strict();
