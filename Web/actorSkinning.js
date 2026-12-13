// Each photographed figure has exactly two possible influences per vertex.
// Its lighting and depth passes use the same deformation, including bind space.
export function applyActorSkinning(shader) {
  shader.vertexShader=shader.vertexShader
    .replace('#include <skinbase_vertex>', `
#ifdef USE_SKINNING
  mat4 actorPose = skinWeight.x * getBoneMatrix(skinIndex.x)
                 + skinWeight.y * getBoneMatrix(skinIndex.y);
#endif`)
    .replace('#include <skinnormal_vertex>', `
#ifdef USE_SKINNING
  mat3 actorNormal = mat3(bindMatrixInverse) * mat3(actorPose) * mat3(bindMatrix);
  objectNormal = actorNormal * objectNormal;
  #ifdef USE_TANGENT
    objectTangent = actorNormal * objectTangent;
  #endif
#endif`)
    .replace('#include <skinning_vertex>', `
#ifdef USE_SKINNING
  transformed = (bindMatrixInverse * (actorPose * (bindMatrix * vec4(transformed, 1.0)))).xyz;
#endif`)
}
