// Run with node --test Astra/Tests/feature-request.test.mjs
#include <cassert>
#include <cstdio>
#include <string>
using TCHAR=char16_t;
#define TEXT(value) u##value
#include "../Source/Astral/FeatureFields.inl"

int main(){
    FFeatureFields fields;
    for(auto& flag:fields.Wizard)flag=true;
    for(auto& flag:fields.Level)flag=true;
    fields.SelectMode(1);
    for(int i=0;i<8;i++)assert(fields.Level[i]==(i<4)&&fields.Visible(i)==(i<4));
    fields.SelectMode(0);
    for(int i=0;i<8;i++)assert(fields.Visible(i)&&fields.Level[i]==(i<4));
    for(auto& flag:fields.Level)flag=true;
    fields.SelectMode(2);
    for(int i=0;i<8;i++)assert(fields.Level[i]==(i>=4)&&fields.Visible(i)==(i>=4));
    for(auto flag:fields.Wizard)assert(flag);
    assert(fields.Limit==2500);
    std::u16string text(75,u'a');
    text+=u"🌠\n\n";
    text+=std::u16string(2500-text.size(),u'x');
    auto line=text.data();
    assert(fields.EndOfRow(line,0,2500)==77);
    assert(fields.Previous(line,77)==75&&fields.Next(line,75,2500)==77);
    assert(fields.Previous(line,0)==0&&fields.Next(line,2500,2500)==2500);
    int rows=0;
    for(int start=0;start<2500;rows++){
        int end=fields.EndOfRow(line,start,2500);
        assert(end>=start&&end<=2500);
        if(rows==1)assert(start==78&&end==78);
        start=end+(end<2500&&line[end]==u'\n');
    }
    assert(rows==34);
    // Emit the actual wire labels for comparison to the browser schema.
    auto print=[](const TCHAR* label){
        for(;*label;label++){
            assert(*label<128||*label==0xb7);
            if(*label==0xb7)std::putchar(0xc2);
            std::putchar(*label);
        }
        std::putchar('\n');
    };
    for(auto mode:fields.Modes)print(mode);
    for(auto wizard:fields.Wizards)print(wizard);
    for(auto level:fields.Levels)print(level);
}
