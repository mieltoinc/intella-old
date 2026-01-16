// utils/id.util.ts
import { monotonicFactory, decodeTime } from 'ulid';
import { UUIDtoULID, ULIDtoUUID } from "ulid-uuid-converter";

export class IdGenerator {
  private static ulid = monotonicFactory();

  /**
   * Generate a ULID and convert it to UUID format.
   * This method creates a new ULID and its corresponding UUID.
   * 
   * @returns {[string, string]} A tuple containing the generated ULID and UUID.
   * 
   * @example
   * const [ulid, uuid] = IdGenerator.generateIds();
   * console.log(ulid); // Example output: "01F8MECHZX3TBZ7C8F8M8F8M8F"
   * console.log(uuid); // Example output: "550e8400-e29b-41d4-a716-446655440000"
   */
  static generateIds(): [string, string] {
    const ulid = this.ulid();
    const uuid = this.ulidToUuid(ulid);
    return [ulid, uuid];
  }

  static generatePrefixUlid(prefix: string): string {
    const ulid = this.ulid();
    return `${prefix}_${ulid}`
  }

  /**
   * Convert a ULID to UUID format.
   * This method takes a ULID string and converts it into its corresponding UUID representation.
   * 
   * @param ulid - The ULID string to be converted.
   * @returns {string} The UUID string corresponding to the provided ULID.
   * 
   * @example
   * const uuid = IdGenerator.ulidToUuid("01F8MECHZX3TBZ7C8F8M8F8M8F");
   * console.log(uuid); // Example output: "550e8400-e29b-41d4-a716-446655440000"
   */
  static ulidToUuid(ulid: string): string {
    const uuid = ULIDtoUUID(ulid);
    return uuid;
  }

  /**
   * Convert a UUID to ULID format.
   * This method takes a UUID string and converts it into its corresponding ULID representation.
   * 
   * @param uuid - The UUID string to be converted.
   * @returns {string} The ULID string corresponding to the provided UUID.
   * 
   * @example
   * const ulid = IdGenerator.uuidToUlid("550e8400-e29b-41d4-a716-446655440000");
   * console.log(ulid); // Example output: "01F8MECHZX3TBZ7C8F8M8F8M8F"
   */
  static uuidToUlid(uuid: string): string {
    const ulid = UUIDtoULID(uuid);
    return ulid;
  }

  /**
   * Get timestamp from ULID.
   * This method extracts the timestamp from a given ULID string, returning the time in milliseconds since the Unix epoch.
   * 
   * @param ulid - The ULID string from which to extract the timestamp.
   * @returns {number} The timestamp in milliseconds.
   * 
   * @example
   * const timestamp = IdGenerator.getTimestampFromUlid("01F8MECHZX3TBZ7C8F8M8F8M8F");
   * console.log(timestamp); // Example output: 1622547800000
   */
  static getTimestampFromUlid(ulid: string): number {
    return decodeTime(ulid);
  }
}