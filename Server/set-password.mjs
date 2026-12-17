import {writeFile} from 'node:fs/promises'
import {createInterface} from 'node:readline/promises'
import {Writable} from 'node:stream'
import {stdin, stdout} from 'node:process'
import {createVerifier} from './password.mjs'

async function provision() {
  if (!stdin.isTTY || !stdout.isTTY || process.argv.length !== 3) {
    throw Error('Run node Server/set-password.mjs <new-file> in an interactive terminal.')
  }
  const silent = new Writable({write(chunk, encoding, done) { done() }})
  const tty = createInterface({input: stdin, output: silent, terminal: true, historySize: 0})
  const cancel = new AbortController()
  tty.on('SIGINT', () => tty.close())
  tty.on('close', () => cancel.abort())
  const ask = async prompt => {
    stdout.write(prompt)
    try { return await tty.question('', {signal: cancel.signal}) }
    finally { stdout.write('\n') }
  }
  let password
  try {
    password = await ask('Nightward password (12+ characters, hidden)  ')
    if (password !== await ask('Repeat password  ')) throw Error('Passwords did not match.')
  } finally {
    tty.close()
  }
  const verifier = await createVerifier(password)
  await writeFile(process.argv[2], verifier + '\n', {flag: 'wx', mode: 0o600})
  console.log('Saved Nightward password verifier.')
}

provision().catch(error => {
  console.error(error.code === 'EEXIST' ? 'Destination already exists. Choose a new file.' : error.message)
  process.exitCode = 1
})
