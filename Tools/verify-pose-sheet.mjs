// node Tools/verify-pose-sheet.mjs [output.jpg]
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {poseSheet} from '../Server/poseSheet.mjs'
import {titan} from './verify-titan.mjs'

const design=await titan()
await assert.rejects(poseSheet({}),/Invalid pose sheet design/)
await assert.rejects(poseSheet(design,AbortSignal.abort()),{name:'AbortError'})
const jpeg=await poseSheet(design)
assert.match(jpeg,/^data:image\/jpeg;base64,/)
const bytes=Buffer.from(jpeg.split(',')[1],'base64')
assert.equal(bytes.readUInt16BE(0),0xffd8)
assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9)
assert.ok(bytes.length>50000,'Expected six detailed views of the Titan')
if(process.argv[2])await writeFile(process.argv[2],bytes)
console.log('Titan pose sheet passed',bytes.length,'JPEG bytes')
