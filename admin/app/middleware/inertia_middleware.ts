import KVStore from '#models/kv_store'
import { DockerService } from '#services/docker_service'
import { SystemService } from '#services/system_service'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import BaseInertiaMiddleware from '@adonisjs/inertia/inertia_middleware'
import type { InferSharedProps } from '@adonisjs/inertia/types'

let _assistantNameCache: { value: string; expiresAt: number } | null = null

export function invalidateAssistantNameCache() {
  _assistantNameCache = null
}

export default class InertiaMiddleware extends BaseInertiaMiddleware {
  share() {
    return {
      appVersion: () => SystemService.getAppVersion(),
      environment: process.env.NODE_ENV || 'production',
      isKubernetesMode: () => DockerService.isKubernetesMode(),
      aiAssistantName: async () => {
        const now = Date.now()
        if (_assistantNameCache && now < _assistantNameCache.expiresAt) {
          return _assistantNameCache.value
        }
        const customName = await KVStore.getValue('ai.assistantCustomName')
        const value = customName && customName.trim() ? customName : 'AI Assistant'
        _assistantNameCache = { value, expiresAt: now + 60_000 }
        return value
      },
    }
  }
  async handle(ctx: HttpContext, next: NextFn) {
    await this.init(ctx)
    const output = await next()
    this.dispose(ctx)
    return output
  }
}
declare module '@adonisjs/inertia/types' {
  export interface SharedProps extends InferSharedProps<InertiaMiddleware> {}
}
