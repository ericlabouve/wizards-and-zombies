#include "../Source/Nightward/VigilMenu.h"
#include <cassert>
#include <cstdio>
#include <initializer_list>

using namespace VigilMenu;
static void page(Page screen,bool story,bool duo,std::initializer_list<Item> expected){
    const Item* rows=Items(screen,story,duo);
    int i=0;
    for(Item item:expected)assert(rows[i++]==item);
    assert(rows[i]==Item::None);
    for(int j=0;j<i;j++){
        assert(Step(screen,story,rows[j],1,duo)==rows[(j+1)%i]);
        assert(Step(screen,story,rows[j],-1,duo)==rows[(j+i-1)%i]);
    }
}
int main(){
    using I=Item;using P=Page;
    page(P::Home,false,false,{I::Survival,I::Adventure,I::Guides,I::Settings});
    page(P::Guides,false,false,{I::Book,I::Shards,I::Back});
    page(P::Settings,false,false,{I::View,I::Hands,I::Aim,I::Controls,I::Music,I::Back});
    page(P::MainSettings,false,false,{I::View,I::Hands,I::Aim,I::Controls,I::Music,I::ResetStory,I::Back});
    page(P::ConfirmReset,false,false,{I::Cancel,I::ResetStory});
    page(P::Chapters,true,false,{I::Wizard,I::Map,I::Players,I::Begin,I::Back});
    page(P::Chapters,true,true,{I::Wizard,I::Map,I::Players,I::Inputs,I::Begin,I::Back});
    page(P::Pause,false,false,{I::Resume,I::Guides,I::Settings,I::Home});
    page(P::Result,true,false,{I::Replay,I::Home});
    page(P::Selection,false,true,{I::Wizard,I::Map,I::Players,I::Fill,I::Inputs,I::Begin,I::Back});
    page(P::Selection,false,false,{I::Wizard,I::Map,I::Players,I::Fill,I::Begin,I::Back});
    page(P::Selection,true,true,{I::Wizard,I::Players,I::Inputs,I::Begin,I::Back});
    page(P::Selection,true,false,{I::Wizard,I::Players,I::Begin,I::Back});
    for(int first=0;first<4;first++)for(int second=0;second<4;second++)if(first!=second){
        for(int startingSeat=0;startingSeat<2;startingSeat++){
            Picks picks{};assert(!picks.ready(1)&&!picks.ready(2));
            for(int seat:{startingSeat,1-startingSeat}){
                const int chosen=seat==0?first:second;
                for(int n=0;n<4&&picks.cursor[seat]!=chosen;n++)picks.move(seat,1);
                assert(picks.chosen[seat]==-1&&picks.confirm(seat));
                assert(picks.chosen[seat]==chosen);
            }
            assert(picks.ready(1)&&picks.ready(2));
            picks.cursor[0]=second;assert(!picks.confirm(0)&&picks.chosen[0]==first);
            for(int n=0;n<8;n++){picks.move(1,-1);assert(picks.cursor[1]!=first);}
            assert(picks.chosen[1]==second);
            picks={};assert(!picks.ready(1)&&picks.chosen[1]==-1);
        }
    }
    std::puts("Native menu routes, navigation wrapping, fresh empty picks, all 12 pairs in both confirmation orders and collision rejection passed.");
}
