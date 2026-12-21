if (uPlan < .5) {
          col *= shade * mix(0.88, 1.0, vC0.r);
        } else if (vLayer < 11.5 && idx < 7.5) {
          float h = clamp((vWorldPos.y - 2.) / 34., 0., 1.);
          if (idx > 3.5 && sub < 15.) {
            // Centre of each motorway lane. Fade narrow stripes in overview.
            vec3 lane = mix(vec3(.91,.679,.325),vec3(.866,.81,.654),uDay);
            vec3 deck = mix(vec3(.575,.595,.686),vec3(.836,.843,.9),uDay);
            col = mix(deck,lane,1. - .65 * smoothstep(2300.,7000.,uCamDist));
          } else if (idx < .5) {
            col = mix(vec3(.575,.595,.686),vec3(.836,.843,.9),uDay);
          } else if (idx < 1.5) {
            col = mix(vec3(.46,.51,.625),vec3(.838,.836,.895),uDay);
          } else if (idx < 2.5) {
            col = mix(vec3(.37,.425,.54),vec3(.795,.805,.856),uDay);
          }
          col += (h - .45) * .083;
        }
