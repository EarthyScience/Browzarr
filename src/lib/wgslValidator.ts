import { InitializeDevice } from '@/gpu/webGPU'

export const wgslValidator = async (source: string) => {
    const { device } = await InitializeDevice()
    if (!device) return { ok: false, log: "WebGPU not supported" }
    const code = `fn applyColorScale(x: f32) -> f32 { return ${source}; }` 
    const info = await device.createShaderModule({ code }).getCompilationInfo()
    const log = info.messages.filter(m => m.type === 'error').map(m => m.message).join('\n')
    return { ok: !log, log }
}
