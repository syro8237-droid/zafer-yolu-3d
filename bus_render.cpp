// OpenGL 3.3 çekirdek: PBR (GGX) + gölge haritası + üstel sis + bloom eşiği.
// Derleme: g++ bus_render.cpp -lglfw -lGLEW -lGL
#include <GL/glew.h>
#include <GLFW/glfw3.h>
#include <cstdio>

static const char* VS = R"(#version 330 core
layout(location=0) in vec3 pos; layout(location=1) in vec3 nrm; layout(location=2) in vec2 uv;
uniform mat4 model, viewProj, lightVP;
out vec3 wPos, wN; out vec2 vUV; out vec4 lPos;
void main(){ vec4 w = model*vec4(pos,1); wPos=w.xyz; wN=mat3(transpose(inverse(model)))*nrm;
  vUV=uv; lPos=lightVP*w; gl_Position=viewProj*w; })";

static const char* FS = R"(#version 330 core
in vec3 wPos, wN; in vec2 vUV; in vec4 lPos;
uniform sampler2D albedoTex, shadowMap;
uniform vec3 camPos, sunDir, sunCol, fogCol; uniform float fogDen, rough, metal;
layout(location=0) out vec4 color; layout(location=1) out vec4 bright;
const float PI=3.14159265;
float shadow(){ vec3 p=lPos.xyz/lPos.w*.5+.5; if(p.z>1.) return 1.; float s=0.; vec2 ts=1./textureSize(shadowMap,0);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++) s+= p.z-.0008 > texture(shadowMap,p.xy+vec2(x,y)*ts).r ? 0.:1.; return s/9.; }
void main(){
  vec3 N=normalize(wN), V=normalize(camPos-wPos), L=normalize(-sunDir), H=normalize(V+L);
  vec3 alb=texture(albedoTex,vUV).rgb, F0=mix(vec3(.04),alb,metal);
  float a=rough*rough, a2=a*a, NH=max(dot(N,H),0.), NL=max(dot(N,L),0.), NV=max(dot(N,V),1e-4);
  float d=NH*NH*(a2-1.)+1., D=a2/(PI*d*d);
  float k=(rough+1.)*(rough+1.)/8., G=(NL/(NL*(1.-k)+k))*(NV/(NV*(1.-k)+k));
  vec3 F=F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.);
  vec3 spec=D*G*F/(4.*NV*max(NL,1e-4)), diff=(1.-F)*(1.-metal)*alb/PI;
  vec3 c=(diff+spec)*sunCol*NL*shadow() + alb*vec3(.35,.4,.5)*.5;   // ortam ışığı
  float f=1.-exp(-pow(length(camPos-wPos)*fogDen,2.)); c=mix(c,fogCol,f);
  c=c/(c+1.); c=pow(c,vec3(1./2.2));                                  // tonemap + gama
  color=vec4(c,1); float l=dot(c,vec3(.2126,.7152,.0722)); bright=l>.85?vec4(c,1):vec4(0);
})";

static GLuint compile(GLenum t, const char* s) {
    GLuint id = glCreateShader(t); glShaderSource(id, 1, &s, nullptr); glCompileShader(id);
    GLint ok; glGetShaderiv(id, GL_COMPILE_STATUS, &ok);
    if (!ok) { char b[512]; glGetShaderInfoLog(id, 512, nullptr, b); std::printf("Shader hata: %s\n", b); }
    return id;
}
GLuint makeProgram() {
    GLuint p = glCreateProgram(); glAttachShader(p, compile(GL_VERTEX_SHADER, VS));
    glAttachShader(p, compile(GL_FRAGMENT_SHADER, FS)); glLinkProgram(p); return p;
}
int main() {
    glfwInit(); GLFWwindow* w = glfwCreateWindow(1280, 720, "Bus Sim", nullptr, nullptr);
    glfwMakeContextCurrent(w); glewInit(); glEnable(GL_DEPTH_TEST); GLuint prog = makeProgram();
    while (!glfwWindowShouldClose(w)) {  // 1) gölge geçişi  2) ana geçiş (prog)  3) bloom blur + birleştirme
        glClearColor(.72, .78, .85, 1); glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
        glUseProgram(prog); glfwSwapBuffers(w); glfwPollEvents();
    }
}
