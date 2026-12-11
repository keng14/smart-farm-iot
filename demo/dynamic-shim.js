import { lazy, Suspense, createElement } from 'react';
// Stand-in for next/dynamic in the static artifact build.
export default function dynamic(load, { loading } = {}) {
  const C = lazy(load);
  return (props) => createElement(Suspense, { fallback: loading ? createElement(loading) : null }, createElement(C, props));
}
