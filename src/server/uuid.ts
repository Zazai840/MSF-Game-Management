/**
 * An id read from the database, spelled into a multi-statement query. Several statements travel in one round trip only
 * when the query has no parameters; the check keeps a stray value from ever being spelled into SQL.
 */
export function uuidLiteral(id:string):string {
  if(!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) throw new Error('Not an id');
  return `'${id}'`;
}
