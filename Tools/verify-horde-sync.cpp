// Standalone online simulation stress. The production snapshot ABI has 44
// enemy rows; never pass the enlarged test world to the WebGL bridge.
// clang++ -std=c++17 -O3 Tools/verify-horde-sync.cpp -o .web-build/horde-sync
// For an enlarged simulation, compile a test-only copy of the header:
// sed 's/MaxDead = 44/MaxDead = 256/' Source/Nightward/Simulation.h > .web-build/horde.h
// clang++ -std=c++17 -O3 -I Source/Nightward -DEXPANDED_HORDE Tools/verify-horde-sync.cpp -o .web-build/horde-256
#ifdef EXPANDED_HORDE
#include "../.web-build/horde.h"
static_assert(Night::MaxDead == 256, "Expected expanded test fixture");
#else
#include "../Source/Nightward/Simulation.h"
#endif
#include <algorithm>
#include <cassert>
#include <chrono>
#include <cmath>
#include <cstdio>

using namespace Night;
using Clock = std::chrono::steady_clock;
static constexpr int ticks = 1800;
static constexpr int heroes[] = {3, 2, 0, 1};
static Simulation clients[4];

static void fill(Simulation& g) {
    // The Glass Newt borrows one horde slot when it breaches.
    const int reserved = g.map == 4 && g.belowGlass();
    while (g.living < MaxDead - reserved) {
        V p;
        do {
            const auto axis = [&] { return (int(g.roll(2001)) - 1000) * (g.mapLimit() - 1) / 1000; };
            p = {axis(), axis()};
        } while (!g.clear(p, p, .65f));
        const int i = g.living + g.kills;
        auto* enemy = g.addDead(p, i%13 == 0 ? 2 : i%3 == 0 ? 1 : 0);
        assert(enemy);
    }
}

static void setup(Simulation& g, int map, int coast) {
    g.start(heroes[0], map, 82131 + map);
    g.configureOnline(4, heroes);
    g.raisedTerrain = map == 1;
    g.opened = (1 << g.arena().roomCount) - 1;
    if (map == 4) {
        g.crossing.depth = coast;
        g.placeDragon(coast == 0 ? 1 : coast == 1 ? 3 : coast == 2 ? 4 : 5, 5);
        g.dragonPhase(coast == 3 ? 8 : 3, 1);
        if (coast == 3) g.dragon.hp = 0;
        else g.dragon.hp = g.dragon.maxHp = 1000000;
    }
    g.rebuildMap();
    for (auto& e : g.dead) e = {};
    g.living = 0;
    g.wave = 57;
    g.nextWave();
    assert(g.pending == 300);
    for (int i = 0; i < 4; ++i) {
        g.restoreProgress(totalXPForLevel(18), 896, i);
        g.player(i).invulnerable = 120; // Keep all four inputs active under load.
        g.player(i).powerScale = 9;
    }
    fill(g);
    g.pending -= g.living;
}

static void check(V a, V b) { assert(a.x == b.x && a.z == b.z); }
static void actor(const Actor& a, const Actor& b) {
    check(a.p, b.p);
    check(a.dir, b.dir);
    check(a.mind.seen, b.mind.seen);
    assert(a.type == b.type && a.hp == b.hp && a.moving == b.moving && a.speed == b.speed);
    assert(a.mind.victim == b.mind.victim && a.mind.check == b.mind.check);
    assert(a.entryPhase == b.entryPhase && a.entryT == b.entryT);
    assert(a.stun == b.stun && a.attack == b.attack && a.shield == b.shield && a.casting == b.casting);
}
static void compare(const Simulation& a, const Simulation& b) {
    assert(a.seed == b.seed && a.lootSeed == b.lootSeed);
    assert(a.kills == b.kills && a.living == b.living && a.pending == b.pending && a.wave == b.wave);
    if (a.map == 4) {
        check(a.court.twin,b.court.twin);
        check(a.newt.point,b.newt.point);
        assert(a.court.move == b.court.move && a.newt.phase == b.newt.phase && a.newt.slot == b.newt.slot);
        assert(a.orrery.serial == b.orrery.serial && a.orrery.crossed == b.orrery.crossed);
        assert(a.ink.phase == b.ink.phase && a.nacre.mask == b.nacre.mask);
    }
    check(a.dragon.p, b.dragon.p);
    assert(a.dragon.hp == b.dragon.hp && a.dragon.state == b.dragon.state);
    for (int j = 0; j < MaxDead; ++j) actor(a.dead[j], b.dead[j]);
    for (int j = 0; j < 4; ++j) {
        actor(a.party[j], b.party[j]);
        const auto& x = a.player(j);
        const auto& y = b.player(j);
        assert(x.castMana == y.castMana && x.target == y.target && x.xp == y.xp);
        assert(x.gestureSlot == y.gestureSlot && x.castStage() == y.castStage() && x.castPhase() == y.castPhase());
    }
    assert(a.eventCount == b.eventCount);
    for (int j = 0; j < a.eventCount; ++j) {
        const auto& x = a.events[j];
        const auto& y = b.events[j];
        assert(x.type == y.type && x.who == y.who && x.slot == y.slot && x.size == y.size);
        check(x.a, y.a);
        check(x.b, y.b);
    }
}

int main() {
    constexpr const char* shores[] = {"Salt Wake","Inverted Sea","Dead Engine","Astra's World"};
    for (int scenario = 0; scenario < 7; ++scenario) {
        const int map = scenario < 3 ? scenario : 4, coast = scenario - 3;
        for (auto& g : clients) setup(g, map, coast);
        auto& ref = clients[0];
        int breached = 0, peak = 0, crowded = 0, releases = 0, maxEvents = 0;
        double samples[ticks * 4], sum = 0;
        const auto start = Clock::now();
        for (int t = 0; t < ticks; ++t) {
            // Replace casualties immediately to keep the measured load
            // at the cap rather than timing an empty courtyard.
            for (auto& g : clients) fill(g);
            breached += ref.newt.slot != 0;
            peak = std::max(peak, ref.living);
            crowded += ref.living >= 200;
            Simulation::PlayerInput controls[4];
            for (int who = 0; who < 4; ++who) {
                const float phase = t * .031f + who * 1.57f;
                const V move{std::cos(phase), std::sin(phase)};
                const int slot = t%120 < 20 ? (1 + (t/120 + who)%9) : 0;
                controls[who] = {move, {-move.z, move.x}, -.09f, slot, 4 | int(t%117 == who)};
            }
            for (int seat = 0; seat < 4; ++seat) {
                auto& g = clients[seat];
                // Different input arrival orders and arbitrary local camera changes.
                g.setSharedCamera((t + seat)%2);
                for (int k = 0; k < 4; ++k) {
                    const int who = (seat + k)%4;
                    g.queueOnline(who, controls[who], (t/180 + who)%2);
                }
                const auto before = Clock::now();
                g.stepOnline(1.f/30);
                const double us = std::chrono::duration<double, std::micro>(Clock::now()-before).count();
                samples[4*t+seat] = us;
                sum += us;
                if (seat) compare(ref, g);
            }
            assert(!ref.over && ref.living >= 0 && ref.living <= MaxDead);
            int alive = 0;
            for (const auto& e : ref.dead) alive += e.hp > 0;
            assert(alive == ref.living);
            maxEvents = std::max(maxEvents, ref.eventCount);
            for (int i = 0; i < ref.eventCount; ++i) releases += ref.events[i].type == Release;
        }
        const double wall = std::chrono::duration<double>(Clock::now()-start).count();
        constexpr int total = 4 * ticks;
        std::sort(samples, samples + total);
        std::printf("%s: peak %d, %d/%d ticks at 200+, %d kills, %d releases, peak %d events. "
                    "Native per client mean %.1f, p95 %.1f, p99 %.1f us, %.0f client ticks/s. "
                    "Four-client wall including comparisons %.3f s.\n",
                    map == 4 ? shores[coast] : arenas[map].name, peak, crowded, ticks, ref.kills, releases, maxEvents,
                    sum/total, samples[total*95/100], samples[total*99/100], 1.e6*total/sum, wall);
        std::fflush(stdout);
        assert(peak == MaxDead && releases > 100 && ref.kills > 0 && maxEvents < MaxEvents);
        if (coast == 3) assert(breached > 0);
        if (MaxDead >= 256) assert(crowded >= ticks*9/10);
    }
}
