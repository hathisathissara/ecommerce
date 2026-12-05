export type ApkArchiveInspection =
  | { valid: true }
  | { valid: false; reason: string };

type BinaryValue = {
  buffer?: unknown;
  position?: unknown;
};

export function toBuffer(value: unknown): Buffer | null {
  if (Buffer.isBuffer(value)) {
    return Buffer.from(value);
  }

  if (value instanceof Uint8Array) {
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  }

  if (value && typeof value === "object") {
    const binary = value as BinaryValue;
    if (
      binary.buffer instanceof Uint8Array &&
      typeof binary.position === "number" &&
      Number.isSafeInteger(binary.position) &&
      binary.position >= 0 &&
      binary.position <= binary.buffer.byteLength
    ) {
      return Buffer.from(binary.buffer.subarray(0, binary.position));
    }
  }

  return null;
}

const END_OF_CENTRAL_DIRECTORY = 0x06054b50;
const CENTRAL_DIRECTORY_FILE_HEADER = 0x02014b50;
const LOCAL_FILE_HEADER = 0x04034b50;
const MAX_ZIP_COMMENT_SIZE = 0xffff;
const MAX_CENTRAL_DIRECTORY_SIZE = 32 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES = 10_000;

export async function inspectApkArchive(
  fileSize: number,
  readRange: (offset: number, length: number) => Promise<Buffer>,
): Promise<ApkArchiveInspection> {
  if (!Number.isSafeInteger(fileSize) || fileSize < 22) {
    return { valid: false, reason: "The file is too small to be a ZIP archive." };
  }

  const tailOffset = Math.max(0, fileSize - 22 - MAX_ZIP_COMMENT_SIZE);
  const tail = await readRange(tailOffset, fileSize - tailOffset);
  let endOffset = -1;

  for (let offset = tail.length - 22; offset >= 0; offset -= 1) {
    if (
      tail.readUInt32LE(offset) === END_OF_CENTRAL_DIRECTORY &&
      offset + 22 + tail.readUInt16LE(offset + 20) === tail.length
    ) {
      endOffset = offset;
      break;
    }
  }

  if (endOffset < 0) {
    return {
      valid: false,
      reason: "The ZIP end-of-central-directory record is missing or invalid.",
    };
  }

  const diskNumber = tail.readUInt16LE(endOffset + 4);
  const centralDirectoryDisk = tail.readUInt16LE(endOffset + 6);
  const entriesOnDisk = tail.readUInt16LE(endOffset + 8);
  const entryCount = tail.readUInt16LE(endOffset + 10);
  const centralDirectorySize = tail.readUInt32LE(endOffset + 12);
  const centralDirectoryOffset = tail.readUInt32LE(endOffset + 16);
  const absoluteEndOffset = tailOffset + endOffset;

  if (
    diskNumber !== 0 ||
    centralDirectoryDisk !== 0 ||
    entriesOnDisk !== entryCount ||
    entryCount === 0xffff ||
    centralDirectorySize === 0xffffffff ||
    centralDirectoryOffset === 0xffffffff
  ) {
    return {
      valid: false,
      reason: "Multi-disk and ZIP64 APK archives are not supported.",
    };
  }
  if (entryCount === 0 || entryCount > MAX_ARCHIVE_ENTRIES) {
    return {
      valid: false,
      reason: "The ZIP archive has an invalid number of entries.",
    };
  }
  if (
    centralDirectorySize > MAX_CENTRAL_DIRECTORY_SIZE ||
    centralDirectoryOffset + centralDirectorySize !== absoluteEndOffset
  ) {
    return {
      valid: false,
      reason: "The ZIP central directory is invalid or exceeds the supported size.",
    };
  }

  const centralDirectory = await readRange(
    centralDirectoryOffset,
    centralDirectorySize,
  );
  if (centralDirectory.length !== centralDirectorySize) {
    return {
      valid: false,
      reason: "The ZIP central directory is incomplete.",
    };
  }

  let cursor = 0;
  let hasAndroidManifest = false;
  for (let entryIndex = 0; entryIndex < entryCount; entryIndex += 1) {
    if (
      cursor + 46 > centralDirectory.length ||
      centralDirectory.readUInt32LE(cursor) !== CENTRAL_DIRECTORY_FILE_HEADER
    ) {
      return {
        valid: false,
        reason: "The ZIP central directory contains an invalid entry.",
      };
    }

    const generalPurposeFlags = centralDirectory.readUInt16LE(cursor + 8);
    const compressionMethod = centralDirectory.readUInt16LE(cursor + 10);
    const compressedSize = centralDirectory.readUInt32LE(cursor + 20);
    const uncompressedSize = centralDirectory.readUInt32LE(cursor + 24);
    const fileNameLength = centralDirectory.readUInt16LE(cursor + 28);
    const extraLength = centralDirectory.readUInt16LE(cursor + 30);
    const commentLength = centralDirectory.readUInt16LE(cursor + 32);
    const diskStart = centralDirectory.readUInt16LE(cursor + 34);
    const localHeaderOffset = centralDirectory.readUInt32LE(cursor + 42);
    const entryLength = 46 + fileNameLength + extraLength + commentLength;
    const entryEnd = cursor + entryLength;

    if (
      entryEnd > centralDirectory.length ||
      diskStart !== 0 ||
      compressedSize === 0xffffffff ||
      uncompressedSize === 0xffffffff ||
      localHeaderOffset === 0xffffffff
    ) {
      return {
        valid: false,
        reason: "The ZIP central directory contains an unsupported entry.",
      };
    }

    if (compressionMethod !== 0 && compressionMethod !== 8) {
      return {
        valid: false,
        reason: "The ZIP archive uses an unsupported compression method.",
      };
    }

    const fileName = centralDirectory.subarray(
      cursor + 46,
      cursor + 46 + fileNameLength,
    );
    if (fileName.equals(Buffer.from("AndroidManifest.xml", "ascii"))) {
      hasAndroidManifest = true;
    }

    const localHeader = await readRange(localHeaderOffset, 30);
    if (
      localHeader.length !== 30 ||
      localHeader.readUInt32LE(0) !== LOCAL_FILE_HEADER ||
      localHeader.readUInt16LE(6) !== generalPurposeFlags ||
      localHeader.readUInt16LE(8) !== compressionMethod
    ) {
      return {
        valid: false,
        reason: "A ZIP entry has an invalid local file header.",
      };
    }

    const localFileNameLength = localHeader.readUInt16LE(26);
    const localExtraLength = localHeader.readUInt16LE(28);
    const localFileName = await readRange(
      localHeaderOffset + 30,
      localFileNameLength,
    );
    const dataOffset =
      localHeaderOffset + 30 + localFileNameLength + localExtraLength;
    if (
      !localFileName.equals(fileName) ||
      dataOffset + compressedSize > centralDirectoryOffset
    ) {
      return {
        valid: false,
        reason: "A ZIP entry has invalid file data boundaries.",
      };
    }

    cursor = entryEnd;
  }

  if (cursor !== centralDirectory.length) {
    return {
      valid: false,
      reason: "The ZIP central directory has unexpected trailing data.",
    };
  }
  if (!hasAndroidManifest) {
    return {
      valid: false,
      reason: "The ZIP archive does not contain an AndroidManifest.xml file.",
    };
  }

  return { valid: true };
}
