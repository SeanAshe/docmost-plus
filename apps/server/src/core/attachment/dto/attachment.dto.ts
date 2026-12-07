import {
  buildMessage,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  ValidateBy,
  type ValidationOptions,
} from 'class-validator';
import {
  AttachmentType,
  type DiagramType,
  getDiagramTypes,
  isDiagramType,
} from '../attachment.constants';

function IsDiagramType(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isDiagramType',
      validator: {
        validate: (value): boolean => isDiagramType(value),
        defaultMessage: buildMessage(
          (eachPrefix) =>
            `${eachPrefix}$property must be one of the following values: ${getDiagramTypes().join(', ')}`,
          validationOptions,
        ),
      },
    },
    validationOptions,
  );
}

export class AttachmentInfoDto {
  @IsNotEmpty()
  @IsUUID()
  attachmentId: string;
}

export class DiagramHistoryDto extends AttachmentInfoDto {
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(2_147_483_647)
  beforeVersion?: number;
}

export class DiagramDraftDto {
  @IsUUID()
  draftId: string;

  @IsDiagramType()
  type: DiagramType;

  @IsOptional()
  @IsString()
  pageId?: string;

  @IsOptional()
  @IsUUID()
  templateId?: string;
}

export class DiscardDiagramDraftDto extends DiagramDraftDto {
  @IsUUID()
  checkpointId: string;
}

export class RenameDiagramDto extends AttachmentInfoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;
}

export class DeleteAttachmentDto {
  @IsNotEmpty()
  @IsUUID()
  attachmentId: string;
}

export class PageIdDto {
  @IsString()
  @IsNotEmpty()
  pageId: string;
}

export class RemoveIconDto {
  @IsEnum(AttachmentType)
  @IsIn([
    AttachmentType.Avatar,
    AttachmentType.SpaceIcon,
    AttachmentType.WorkspaceIcon,
  ])
  @IsNotEmpty()
  type: AttachmentType;

  @IsOptional()
  @IsUUID()
  spaceId: string;
}
