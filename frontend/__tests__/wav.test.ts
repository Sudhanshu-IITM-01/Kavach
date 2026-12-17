import { describe, expect, it } from "vitest";

import { concat, encodeWav, resample, WAV_SAMPLE_RATE } from "@/lib/wav";

const ascii = (view: DataView, at: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => view.getUint8(at + i)));

describe("wav", () => {
  it("writes a 16 kHz mono 16-bit PCM header", async () => {
    const blob = encodeWav(new Float32Array([0, 0.5, -0.5, 1]), WAV_SAMPLE_RATE);
    const view = new DataView(await blob.arrayBuffer());
    expect(blob.type).toBe("audio/wav");
    expect(ascii(view, 0)).toBe("RIFF");
    expect(ascii(view, 8)).toBe("WAVE");
    expect(ascii(view, 36)).toBe("data");
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(8);
    expect(view.getInt16(44 + 6, true)).toBe(0x7fff);
  });

  it("clamps samples outside -1..1", async () => {
    const view = new DataView(await encodeWav(new Float32Array([-3]), WAV_SAMPLE_RATE).arrayBuffer());
    expect(view.getInt16(44, true)).toBe(-0x8000);
  });

  it("resamples 48 kHz to a third of the length and joins chunks", () => {
    expect(resample(new Float32Array(48000), 48000, 16000)).toHaveLength(16000);
    const same = new Float32Array([1, 2]);
    expect(resample(same, 16000, 16000)).toBe(same);
    expect(Array.from(concat([new Float32Array([1]), new Float32Array([2, 3])]))).toEqual([1, 2, 3]);
  });
});
