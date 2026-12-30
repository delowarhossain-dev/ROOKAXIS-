import {BadRequestException} from '@nestjs/common';
import {z} from 'zod';

const schema=z.object({v:z.literal(1),at:z.iso.datetime({precision:6}),id:z.string().uuid()}).strict();
export function readArchiveCursor(value:unknown):{at:string;id:string}|null {
  if(value===undefined)return null;
  try{
    if(typeof value!=='string'||value.length>256||!value.length||!/^[A-Za-z0-9_-]+$/.test(value))throw Error();
    const bytes=Buffer.from(value,'base64url');
    if(bytes.toString('base64url')!==value)throw Error();
    return schema.parse(JSON.parse(bytes.toString('utf8')));
  }catch{throw new BadRequestException('Invalid archive cursor. Refresh your game history and try again.');}
}
export function archiveCursor(at:string,id:string):string {
  return Buffer.from(JSON.stringify({v:1,at,id}),'utf8').toString('base64url');
}
