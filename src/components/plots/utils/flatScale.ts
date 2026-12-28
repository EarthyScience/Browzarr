export const getFlatScale = (flipY: boolean, analysisDim: number | null): [number, number, number] => {
    if (analysisDim === 2) return [flipY ? -1 : 1, -1, 1] // Rotated a quarter turn, with Y along the plane's width
    return [1, flipY && analysisDim !== 1 ? -1 : 1, 1] // Y is reduced away when analysisDim is 1
}
