// js/lib/three.min.js 를 만드는 파일 (Three.js 0.187.0 에서 3D 시점에 쓰는 것만 골라서 한 파일로)
//  다시 만들기: npm i three@0.187.0 esbuild
//              npx esbuild tools/three-entry.js --bundle --minify --format=iife --global-name=THREE --outfile=js/lib/three.min.js
export { WebGLRenderer, Scene, PerspectiveCamera, Matrix4, Vector3, Quaternion, Color, Group, Mesh, MeshLambertMaterial, MeshBasicMaterial,
  BoxGeometry, SphereGeometry, CylinderGeometry, CapsuleGeometry, PlaneGeometry, CircleGeometry, HemisphereLight, DirectionalLight, AmbientLight,
  CanvasTexture, LineSegments, LineBasicMaterial, BufferGeometry, Float32BufferAttribute, PCFSoftShadowMap, SRGBColorSpace, DoubleSide, Raycaster, Vector2, Plane, NearestFilter, Euler,
  ShaderMaterial, WebGLRenderTarget, FramebufferTexture } from 'three';
