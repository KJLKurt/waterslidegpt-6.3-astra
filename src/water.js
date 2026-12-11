import * as T from 'three'
import { GAP, LAND, FORK } from './course.js'

export const clock = { value: 0 }
export function water(inner = false, ocean = false) {
  const mat = new T.MeshPhongMaterial({ color: 0xffffff, shininess: 38, specular: 0x688694 })
  mat.customProgramCacheKey = () => '' + inner + ocean
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.now = clock
    shader.vertexShader =
      'varying vec2 stream;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n stream = ' + (ocean ? 'position.xy' : 'uv') + ';',
      )
    shader.fragmentShader =
      'varying vec2 stream; uniform float now;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      float x=stream.x, y=stream.y;
      vec2 p=stream*vec2(${ocean ? '.28,.34' : '1.75,.67'});
      p.y-=now*${ocean ? '.35' : '2.2'};
      p+=.55*sin(p.yx*1.7+now)+.32*cos(p*2.2-now*.8);
      float waves=sin(p.x+p.y)+sin(1.41*p.x-p.y)+sin(p.y*1.23+now);
      float light=1.-smoothstep(.015,.16,abs(waves));
      float shade=.4+.2*sin(.65*p.x+sin(.4*p.y))+.19*cos(.86*p.y+.4*p.x);
      vec3 col=mix(vec3(.002,.38,.78),vec3(.003,.82,.94),shade);
      ${
        ocean
          ? `
        col=mix(vec3(.008,.23,.58),vec3(.005,.62,.77),shade);
        col+=.10*light+.28*smoothstep(2.75,2.96,waves);
      `
          : `
        float edge=${inner ? '2.65' : '7.'}-abs(x);
        col+=light*(.15+.10*sin(.3*p.y))+.51*smoothstep(2.7,2.97,waves);
        col+=vec3(.41,.29,.23)*(1.-smoothstep(.0,1.6,edge+.12*waves));
        col+=.27*smoothstep(.962,1.,sin(7.*x+.26*p.y+.17*sin(p.y)))*smoothstep(.22,.99,sin(p.y*.64));
        ${
          inner
            ? 'col=mix(col,vec3(.45,.075,1.),.60);'
            : `
          if (y>206. && y<${GAP}. && x>${FORK}) {
            col=mix(col,vec3(.46,.05,1.),.76);
            if (x<${FORK + 0.11}) col=vec3(1.);
          }
          if(y>${GAP}. && y<${LAND}. && x>${FORK - 0.17}) col=vec3(1.);
          if(y>848. && y<851.) col=vec3(.023,.04,.11)+.95*mod(floor(y*1.33)+floor(x*1.33),2.);
        `
        }
      `
      }
      diffuseColor.rgb = col;`,
      )
  }
  return mat
}
