#include "../../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
#include <string>

// Run the same shortcut functions as the Unreal viewport, with one sampled
// key and the real player's learned slots and mana.
namespace EKeys {enum Key {None,One,Two,Three,Four,Five,Six,Seven,Eight,Nine,Zero,M,N,V,F3,G,Slash};}
using FKey=EKeys::Key;
#define TEXT(text) text
struct Fixture {
    Night::Simulation G{};
    FKey Key=EKeys::None;
    bool Editing=false,WorkshopTyping=false,Rebinding=false;
    bool Menu=false,InGamePanel=false,SoundEnabled=true,ShowFPS=false;
    int MusicMode=2,Saves=0;
    std::string Message;
    void Preferences(bool save){if(save)++Saves;}
    void Notify(const char* text){Message=text;}
    bool BindingActive()const{return Rebinding;}
    bool Tap(FKey key)const{return key==Key;}
    #include "../Source/Astral/Shortcuts.inl"
};
static Fixture input;
int main(){
    auto& player=input.G.player(0);
    int equipped=2;
    player.learned=1023;player.castMana=200;
    for(int i=0;i<10;++i){
        input.Key=FKey(EKeys::One+i);
        assert(input.DirectSlot(0,equipped)==i);
        assert(equipped==(i<2?2:i));
    }
    assert(player.castMana==200);
    player.learned=7;
    input.Key=EKeys::Four;
    assert(input.DirectSlot(0,equipped)<0&&equipped==9&&input.Message=="Spell locked");
    input.Key=EKeys::Three;player.castMana=0;
    assert(input.DirectSlot(0,equipped)<0&&equipped==9&&input.Message=="Gathering mana");
    player.castMana=200;
    for(auto* block:{&input.Editing,&input.WorkshopTyping,&input.Rebinding}){
        *block=true;
        input.Key=EKeys::Two;assert(input.DirectSlot(0,equipped)<0);
        for(auto key:{EKeys::N,EKeys::M,EKeys::V}){input.Key=key;input.GlobalShortcuts();}
        assert(input.SoundEnabled&&input.MusicMode==2&&!input.ShowFPS&&!input.Saves);
        *block=false;
    }
    for(auto key:{EKeys::G,EKeys::Slash}){input.Key=key;input.GlobalShortcuts();assert(input.NumberSlot()<0);}
    assert(!input.Saves&&!input.ShowFPS);
    input.InGamePanel=true;
    input.Key=EKeys::N;input.GlobalShortcuts();assert(input.MusicMode==1);
    input.Key=EKeys::M;input.GlobalShortcuts();assert(!input.SoundEnabled&&input.MusicMode==1);
    input.Key=EKeys::N;input.GlobalShortcuts();assert(!input.SoundEnabled&&input.MusicMode==0);
    input.GlobalShortcuts();assert(!input.SoundEnabled&&input.MusicMode==2&&input.Saves==4);
    input.Key=EKeys::V;input.GlobalShortcuts();assert(input.ShowFPS);
    input.Key=EKeys::F3;input.GlobalShortcuts();assert(!input.ShowFPS);
    puts("Spell slots, keyboard capture, audio settings and FPS checks passed");
}
