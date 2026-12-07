/** Prints a new random access key for EVENT_ACCESS_KEYS.  Usage: npm run key */
import { generateAccessKey } from "../lib/events-access";

console.log(generateAccessKey());
