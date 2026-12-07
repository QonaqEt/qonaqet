import { describe, expect, it } from 'vitest';
import { forwardedHeaders } from './forwarded';

describe('forwardedHeaders', () => {
  it('appends the peer to an incoming chain and keeps the proto', () => {
    expect(forwardedHeaders({ 'x-forwarded-for': '203.0.113.7', 'x-forwarded-proto': 'https' }, '::ffff:10.0.0.2')).toEqual({
      'x-forwarded-for': '203.0.113.7, 10.0.0.2',
      'x-forwarded-proto': 'https',
    });
  });

  it('starts a chain with the peer when there is none', () => {
    expect(forwardedHeaders({}, '198.51.100.4')).toEqual({ 'x-forwarded-for': '198.51.100.4', 'x-forwarded-proto': 'http' });
  });

  it('omits the chain when the peer is unknown', () => {
    expect(forwardedHeaders({}, undefined)).toEqual({ 'x-forwarded-proto': 'http' });
  });
});
