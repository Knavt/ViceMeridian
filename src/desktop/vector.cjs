module.exports=function vector(html,read){
 function edit(a,b){if(!html.includes(a))throw Error('Missing '+a);html=html.replace(a,()=>b)}
 // A narrow Windows window still uses desktop rendering quality.
 edit('antialias: !IS_MOBILE_UI','antialias: true');
 edit('IS_MOBILE_UI ? (mobileFastMode ? 1.0 : 1.18) : 2','2');
 edit('IS_MOBILE_UI ? (mobileFastMode ? 1.0 : 1.25) : 2','2');
 edit('const bldRadius = IS_MOBILE_UI','const bldRadius = IS_ANDROID');
 edit('let flatActive=false;', 'let flatActive=false;\n'+read('plan.js'));
 // Exactly zero pitch collapses the yaw vector during a flight and can
 // reverse the view through floating point rounding in orbit controls.
 edit('const targetPitch = pitchRad !== null ? pitchRad : desiredAutoPitch(dist);',
      'const targetPitch = Math.max(controls.minPolarAngle,pitchRad ?? desiredAutoPitch(dist));');
 edit('renderer.render(scene, camera);', 'camera.updateMatrixWorld();\n  renderMap(dist);');
 edit('uCamDist: { value: 12000.0 },','uPlan: {value:0},\n  uCamDist: { value: 12000.0 },');
 html=html.replaceAll('uniform float uCamDist;', 'uniform float uPlan;\n    uniform float uCamDist;');
 // Orthographic depth precision is independent of zoom. Avoid raising roads
 // over unrelated structures when zooming out, and lighting each triangle.
 edit('float wSep = clamp(', 'float wSep = uPlan>.5 ? .12 : clamp(');
 edit('p.y += clamp(uCamDist * 0.00014','p.y += uPlan>.5 ? .1 : clamp(uCamDist * 0.00014');
 // Slot 4 contains lane strips about 20 cm ABOVE the road decks.
 // Keep these elevations. The exaggerated perspective offsets bury the lanes.
 edit('p.y += 0.35 + (aColor1.g', 'p.y += uPlan>.5 ? .58 : 0.35 + (aColor1.g');
 edit('float fogF = smoothstep(', 'float fogF = uPlan>.5 ? 0. : smoothstep(');
 edit('float hill = (idx', 'float hill = uPlan>.5 ? 1. : (idx');
 edit('vec3(0.678, 0.722, 0.800)', '(uPlan>.5 ? vec3(.685,.716,.748) : vec3(0.678, 0.722, 0.800))');
 edit('col *= shade * mix(0.88, 1.0, vC0.r);',read('plan-roads.glsl'));
 // Skip translucent 3D highlight geometry that would otherwise paint solid
 // rectangles over bridges in the plan view.
 edit('if (vWorldPos.y < -5000.0) discard;', 'if (vWorldPos.y < -5000.0 || (uPlan>.5 && vLayer>12.5 && vC0.a<.5)) discard;');
 edit('col = mix(cN, cD, uDay);', `if (uPlan>.5) {
          float shallow = clamp((cD.g-.533)*5.65,0.,1.);
          cD = mix(vec3(.20,.563,.697),vec3(.322,.695,.805),shallow);
          cN = mix(vec3(.042,.084,.162),vec3(.093,.195,.293),shallow);
        }
        col = mix(cN, cD, uDay);`);
 edit('float elevBoost = clamp(', 'float elevBoost = uPlan>.5 ? -clamp(vWorldPos.y*.002,0.,.16) : clamp(');
 edit('if (dist < l.minD * 0.7', "const minD=flatActive&&l.cls==='lbl-city'?2200:l.minD;\n      if (dist < minD * 0.7");
 edit('(dist - l.minD * 0.7) / (l.minD *', '(dist - minD * 0.7) / (minD *');
 edit('if (projV.z > 1 || projV.x < -1.15', 'if ((flatActive && (projV.y > 1-112/H || Math.abs(projV.x)>1-40/W)) || projV.z > 1 || projV.x < -1.15');
 // A stationary desktop with no live animations doesn't need to redraw
 // every refresh. Keep rendering on input, loading, movement and GPS updates.
 edit('if (IS_MOBILE_UI) {\n    const camKey =','{\n    const camKey =');
 // A hover changes the highlight once. Holding the pointer over a marker
 // doesn't animate it and should not keep the entire map at full frame rate.
 edit('const camKey = (camera.position.x|0)', "const camKey = (hoveredPoi?.id||'')+'|'+(camera.position.x|0)");
 edit('const isMoving = !!anim', 'const isMoving = player.live || wpGroup.visible || !!anim');
 edit('function markRenderDirty(ms = 900) {', "window.addEventListener('keydown',()=>markRenderDirty());\nwindow.addEventListener('resize',()=>markRenderDirty());\nfunction markRenderDirty(ms = 900) {");
 edit('const modeStr = pitchDeg > 82', 'const modeStr = flatActive');
 html=html.replaceAll('.project(camera)', '.project(mapProjection)')
          .replaceAll('batchVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)',
                      'batchVP.multiplyMatrices(mapProjection.projectionMatrix,mapProjection.matrixWorldInverse)')
          .replaceAll('w<=camera.near*.9','w<=mapProjection.near*.9');
 edit('</head>','<style>\n'+read('plan.css')+'\n'+read('controls.css')+'\n</style>\n</head>');
 if(process.env.VM_VECTOR_TEST==='1')edit(' readyToSave=true;',' readyToSave=true;\n'+read('test-vector.inc'));
 return html;
};
