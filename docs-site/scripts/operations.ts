import snapshot from '../../docs/openapi.json' with { type: 'json' }

type Schema = {
  $ref?: string
  type?: string
  items?: Schema
  anyOf?: Schema[]
}

type Payload = {
  content?: Record<string, { schema?: Schema }>
}

type Operation = {
  tags?: string[]
  summary?: string
  parameters?: Array<{ in: string; name: string; required?: boolean }>
  requestBody?: Payload
  responses: Record<string, Payload>
}

function schemaName(schema?: Schema): string {
  if (schema?.$ref) return schema.$ref.split('/').at(-1) ?? ''
  if (schema?.items) return `${schemaName(schema.items)}[]`
  if (schema?.anyOf) return schema.anyOf.map(schemaName).filter(Boolean).join(' | ')
  return schema?.type ?? ''
}

function payloadLabel(payload: Payload): string {
  return Object.entries(payload.content ?? {})
    .map(([mime, { schema }]) => (mime === 'text/event-stream' ? mime : schemaName(schema) || mime))
    .join(' | ')
}

export function operations(): Array<[string, string, string, string, string[]]> {
  const paths = snapshot.paths as unknown as Record<string, Record<string, Operation>>
  return Object.entries(paths).flatMap(([routePath, methods]) =>
    Object.entries(methods)
      .filter(([verb]) => ['get', 'post', 'put', 'patch', 'delete'].includes(verb))
      .map(([method, op]): [string, string, string, string, string[]] => {
        const parts = (op.parameters ?? [])
          .filter((param) => ['path', 'query'].includes(param.in))
          .map((param) => `${param.in} · ${param.name}${param.required ? '' : '?'}`)
        if (op.requestBody) {
          parts.push(`Thân yêu cầu · ${payloadLabel(op.requestBody)}`)
        }
        for (const [code, response] of Object.entries(op.responses)) {
          parts.push([code, payloadLabel(response)].filter(Boolean).join(' · '))
        }
        return [method.toUpperCase(), routePath, op.summary || routePath, op.tags?.[0] ?? 'Platform & Research', parts]
      }),
  )
}
