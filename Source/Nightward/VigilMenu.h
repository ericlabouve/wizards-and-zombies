#pragma once

namespace VigilMenu {
enum class Item { None, Survival, Adventure, Guides, Settings, Wizard, Players, Fill, Inputs, Map,
                  View, Hands, Aim, Music, Controls, Shards, Begin, Resume, Book, Home, Back, Replay, ResetStory, Cancel, PreviewSpell, PreviewWizard };
enum class Page { Home, Selection, Guides, Settings, Pause, Result, MainSettings, ConfirmReset, Chapters };

inline const Item* Items(Page page,bool adventure,bool duo=false){
    using I=Item;
    static constexpr I home[]={I::Survival,I::Adventure,I::Guides,I::Settings,I::None};
    static constexpr I survival[]={I::Wizard,I::Map,I::Players,I::Fill,I::Begin,I::Back,I::None};
    static constexpr I survivalDuo[]={I::Wizard,I::Map,I::Players,I::Fill,I::Inputs,I::Begin,I::Back,I::None};
    static constexpr I story[]={I::Wizard,I::Players,I::Begin,I::Back,I::None};
    static constexpr I storyDuo[]={I::Wizard,I::Players,I::Inputs,I::Begin,I::Back,I::None};
    static constexpr I chapters[]={I::Wizard,I::Map,I::Players,I::Begin,I::Back,I::None};
    static constexpr I chaptersDuo[]={I::Wizard,I::Map,I::Players,I::Inputs,I::Begin,I::Back,I::None};
    static constexpr I guides[]={I::Book,I::Shards,I::Back,I::None};
    static constexpr I settings[]={I::View,I::Hands,I::Aim,I::Controls,I::Music,I::Back,I::None};
    static constexpr I mainSettings[]={I::View,I::Hands,I::Aim,I::Controls,I::Music,I::ResetStory,I::Back,I::None};
    static constexpr I confirm[]={I::Cancel,I::ResetStory,I::None};
    static constexpr I pause[]={I::Resume,I::Guides,I::Settings,I::Home,I::None};
    static constexpr I result[]={I::Replay,I::Home,I::None};
    switch(page){
    case Page::Home:return home;
    case Page::Selection:return adventure?(duo?storyDuo:story):(duo?survivalDuo:survival);
    case Page::Chapters:return duo?chaptersDuo:chapters;
    case Page::Guides:return guides;
    case Page::Settings:return settings;
    case Page::MainSettings:return mainSettings;
    case Page::ConfirmReset:return confirm;
    case Page::Pause:return pause;
    default:return result;
    }
}
inline Item Step(Page page,bool adventure,Item current,int direction,bool duo=false){
    const Item* list=Items(page,adventure,duo);
    int index=0,count=0;
    for(;list[count]!=Item::None;++count)if(list[count]==current)index=count;
    return list[(index+count+direction)%count];
}

struct Picks {
    int cursor[2]={0,0}, chosen[2]={-1,-1};
    void move(int seat,int direction){
        do{cursor[seat]=(cursor[seat]+4+direction)%4;}while(cursor[seat]==chosen[1-seat]);
    }
    bool confirm(int seat){
        if(cursor[seat]==chosen[1-seat])return false;
        chosen[seat]=cursor[seat];
        return true;
    }
    bool ready(int seats)const{return chosen[0]>=0&&(seats==1||chosen[1]>=0);}
};
// A diagonal tilt selects the stronger axis. Return to the dead zone to repeat
// in the same direction, or rotate the stick to change directions in one move.
inline int StickDirection(float x,float y,int previous){
    const float ax=x<0?-x:x, ay=y<0?-y:y;
    const float threshold=previous?.44f:.57f;
    if(ax<threshold && ay<threshold)return 0;
    if(previous && ax-ay<.08f && ay-ax<.08f){
        if((previous==-1 && x<0)||(previous==1 && x>0)||
           (previous==-2 && y>0)||(previous==2 && y<0))return previous;
    }
    if(ax>ay)return x<0?-1:1;
    return y>0?-2:2;
}
}
