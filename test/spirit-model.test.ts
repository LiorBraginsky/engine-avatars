import { describe, expect, it, vi } from "vitest";
import { holdModel, type Model } from "../avatars/spirit/data.js";

const made = () => {
  const close = vi.fn();
  const load = vi.fn(() => Promise.resolve({ skin: { close } } as unknown as Model));
  return { close, load };
};
const settled = (): Promise<void> => new Promise((done) => setTimeout(done));

describe("the spirit's model", () => {
  it("is loaded once for two spirits and closed once, after the last one", async () => {
    const { close, load } = made();
    const a = holdModel(load);
    const b = holdModel(load);
    expect(load).toHaveBeenCalledTimes(1);
    expect(await a.model).toBe(await b.model);
    a.release();
    a.release();
    await settled();
    expect(close).not.toHaveBeenCalled();
    b.release();
    b.release();
    await settled();
    expect(close).toHaveBeenCalledTimes(1);
  });
  it("is loaded again after everyone let it go, even before it arrived", async () => {
    const first = made();
    const second = made();
    holdModel(first.load).release();
    const next = holdModel(second.load);
    expect(second.load).toHaveBeenCalledTimes(1);
    await settled();
    expect(first.close).toHaveBeenCalledTimes(1);
    expect(second.close).not.toHaveBeenCalled();
    next.release();
  });
  it("is loaded again after a failure, and a late release leaves the new one alone", async () => {
    const failed = holdModel(() => Promise.reject(new Error("offline")));
    await expect(failed.model).rejects.toThrow("offline");
    const { close, load } = made();
    const next = holdModel(load);
    expect(load).toHaveBeenCalledTimes(1);
    failed.release();
    await settled();
    expect(close).not.toHaveBeenCalled();
    expect(holdModel(load).model).toBe(next.model);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
