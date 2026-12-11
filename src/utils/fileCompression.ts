export {
  MAX_UPLOAD_FILE_BYTES,
  MAX_DOCUMENT_UPLOAD_BYTES,
  MAX_VIDEO_UPLOAD_BYTES,
  MAX_BACKUP_FILE_BYTES,
  isVideoFile,
  isAudioFile,
  isAllowedDocumentFile,
  isImageFile,
  estimateDataUrlBytes,
} from './file-compression/fileConstantsAndChecks';

export {
  validateImageFileWithMagicBytes,
  validateVideoFileWithMagicBytes,
  validateBackupFile,
} from './file-compression/fileMagicValidators';

export {
  type BrandingAssetType,
  type OptimizedBrandingAsset,
  optimizeBrandingAssetToDataUrl,
  recompressBrandingDataUrlIfNeeded,
  optimizeCmsImageToDataUrl,
} from './file-compression/imageBrandingOptimizer';

export {
  compressImageToDataUrl,
  captureVideoThumbnailToDataUrl,
  processDocumentUpload,
} from './file-compression/mediaUploadProcessors';
