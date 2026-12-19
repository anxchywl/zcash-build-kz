import { buildZip321Uri, ZNS } from 'zcashname-sdk';

const [name, option, ...extra] = process.argv.slice(2);
if (!name?.trim() || extra.length || (option && option !== '--payment-uri')) {
  console.error('Usage: node resolve.mjs <name> [--payment-uri]');
  process.exit(2);
}

const fetch = globalThis.fetch;
const queriedName = name.trim().toLowerCase();
const elapsedMs = (start) => Number((performance.now() - start).toFixed(2));

globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const requestBody = await request.clone().text();
  const fields = [request.url, ...[...request.headers].flat(), requestBody];
  const trace = {
    method: request.method,
    url: request.url,
    requestBodyBytes: Buffer.byteLength(requestBody),
    requestBody,
    queriedNameInRequest: fields.some((field) => field.toLowerCase().includes(queriedName)),
  };

  const start = performance.now();
  try {
    const response = await fetch(request);
    trace.status = response.status;
    trace.redirected = response.redirected;
    trace.responseBodyBytes = (await response.clone().arrayBuffer()).byteLength;
    return response;
  } catch (error) {
    trace.error = error.cause?.code ?? error.message;
    throw error;
  } finally {
    console.error(JSON.stringify({ ...trace, elapsedMs: elapsedMs(start) }));
  }
};

const start = performance.now();
const zns = new ZNS({ network: 'testnet', timeout: 15_000 });

try {
  const record = await zns.resolveName(name);
  const result = { name, elapsedMs: elapsedMs(start), record };
  if (option === '--payment-uri') {
    if (!record?.address.startsWith('utest1') || !zns.isValidUnifiedAddress(record.address)) {
      throw new Error('No valid testnet unified address for this name');
    }
    result.zip321Uri = buildZip321Uri({
      address: record.address,
      amount: '0.0001',
      memo: 'S3 ZNS spike',
    });
  }
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(JSON.stringify({ name, elapsedMs: elapsedMs(start), error: error.message }));
  process.exitCode = 1;
} finally {
  globalThis.fetch = fetch;
}
