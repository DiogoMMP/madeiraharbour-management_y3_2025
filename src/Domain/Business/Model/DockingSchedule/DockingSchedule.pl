:-dynamic shortest_delay/3.
:-dynamic vessel/5.
:-dynamic best_multicrane_sol/3. % Structure: best_multicrane_sol(SeqTriplets, TotalDelay, NumExtraCranes)

% Ensure data facts are loaded from the local data.pl file
:- ensure_loaded('data.pl').

% ----------------------------
% TEMPORIZATION WITH 24h LIMIT
% ----------------------------

sequence_temporization(LV, SeqTriplets):-
        sequence_temporization1(0, LV, SeqTriplets).

sequence_temporization1(EndPrevSeq,[V|LV],[(V,TInActual,ToutActual)|SeqTriplets]):-
    vessel(V,TIn,_,TUnload,TLoad),
    ( (TIn > EndPrevSeq,!, TInActual is TIn)
    ;   TInActual is EndPrevSeq+1 ),
    ToutActual is TInActual + TUnload + TLoad - 1,
    ToutActual =< 24,
    sequence_temporization1(ToutActual,LV,SeqTriplets).

sequence_temporization1(EndPrevSeq,[V|LV],SeqTriplets):-
    vessel(V,TIn,_,TUnload,TLoad),
    ( (TIn > EndPrevSeq,!, TInActual is TIn)
    ;   TInActual is EndPrevSeq+1 ),
    ToutActual is TInActual + TUnload + TLoad - 1,
    ToutActual > 24, !,
    sequence_temporization1(EndPrevSeq,LV,SeqTriplets).

sequence_temporization1(_,[],[]).

% ---------------------------------
% GREEDY SEQUENCING (MAX WAIT TIME)
% ---------------------------------

sequence_greedy(SeqTriplets) :-
    findall(TIn-V, vessel(V,TIn,_,_,_), TInList),
    keysort(TInList, SortedTInList),
    maplist(arg(2), SortedTInList, LV),
    (LV = [] -> SeqTriplets = [] ; sequence_greedy_aux(0, LV, SeqTriplets)).

sequence_greedy_aux(_, [], []).
sequence_greedy_aux(EndPrevSeq, LV, [(Vessel, TInActual, ToutActual)|SeqTriplets]) :-

    findall(
        WaitTime - (Vessel, TInActual, ToutActual),
        (
            member(Vessel, LV),
            vessel(Vessel, TIn, _, TUnload, TLoad),
            ( (TIn > EndPrevSeq,!, TInActual is TIn)
            ;   TInActual is EndPrevSeq+1 ),
            ToutActual is TInActual + TUnload + TLoad - 1,
            ToutActual =< 24,
            (TInActual > TIn -> WaitTime is TInActual - TIn ; WaitTime is 0)
        ),
        WaitList
    ),

    WaitList = [_-_ | _],  
    keysort(WaitList, SortedWaitList),
    reverse(SortedWaitList, [ _ - (Vessel, TInActual, ToutActual) | _ ]),

    select(Vessel, LV, LVRest),
    sequence_greedy_aux(ToutActual, LVRest, SeqTriplets).

sequence_greedy_aux(_, _, []) :- !.

% --------------------------------
% GREEDY SEQ + DELAY COMPUTATION
% --------------------------------

obtain_seq_greedy_delay(SeqTriplets, SShortestDelay) :-
    sequence_greedy(SeqTriplets),
    sum_delays(SeqTriplets, SShortestDelay), !.

sum_delays([],0).
sum_delays([(V,TInActual,_)|LV],S):-
    vessel(V,TIn,_,_,_),
    (TInActual > TIn -> SV is TInActual - TIn ; SV is 0),
    sum_delays(LV,SLV),
    S is SV + SLV.

obtain_seq_shortest_delay(Dock, StaffList, CraneList,
                          SeqBetterTriplets, SShortestDelay):-
    get_time(Ti),
    obtain_seq_greedy_delay(SeqBetterTriplets, SShortestDelay),
    get_time(Tf),
    T is Tf-Ti,
    nl,
    write('========================================'), nl,
    write('      GREEDY ALGORITHM RESULTS          '), nl,
    write('========================================'), nl,
    format('Assigned Dock: ~w~n', [Dock]),
    format('Assigned Staff: ~w~n', [StaffList]),
    format('Assigned Cranes: ~w~n', [CraneList]),
    nl,
    write('Greedy Sequence: '), write(SeqBetterTriplets), nl,
    write('Greedy Delay: '), write(SShortestDelay), nl,
    show_seq_with_delays(SeqBetterTriplets),
    write('Time to generate solution (Greedy): '), write(T), nl,
    write('========================================'), nl.

% ----------------------
% BRUTE FORCE EXHAUSTIVE
% ----------------------

obtain_seq_shortest_delay_bruteforce(Dock, StaffList, CraneList,
                                     SeqBetterTriplets, SShortestDelay):-
    get_time(Ti),
    (obtain_seq_shortest_delay_bruteforce1 ; true),
    retract(shortest_delay(SeqBetterTriplets, SShortestDelay, _)),
    get_time(Tf),
    T is Tf-Ti,
    nl,
    write('========================================'), nl,
    write('    BRUTE FORCE ALGORITHM RESULTS       '), nl,
    write('========================================'), nl,
    format('Assigned Dock: ~w~n', [Dock]),
    format('Assigned Staff: ~w~n', [StaffList]),
    format('Assigned Cranes: ~w~n', [CraneList]),
    nl,
    write('Best Sequence (Brute Force): '), write(SeqBetterTriplets), nl,
    write('Shortest Delay: '), write(SShortestDelay), nl,
    show_seq_with_delays(SeqBetterTriplets),
    write('Time to generate optimal solution: '), write(T), nl,
    write('========================================'), nl.

obtain_seq_shortest_delay_bruteforce1 :-
    asserta(shortest_delay(_,100000,0)),
    findall(V, vessel(V,_,_,_,_), LV), !,
    permutation(LV, SeqV),
    sequence_temporization(SeqV, SeqTriplets),
    sum_delays(SeqTriplets, S),
    length(SeqTriplets, L),
    compare_shortest_delay(SeqTriplets, S, L),
    fail.

compare_shortest_delay(SeqTriplets,S,L):-
    shortest_delay(_,SLower,LLower),
    ( (S < SLower) ->
        retract(shortest_delay(_,_,_)),
        asserta(shortest_delay(SeqTriplets,S,L))
    ; (S =:= SLower, L > LLower) ->
        retract(shortest_delay(_,_,_)),
        asserta(shortest_delay(SeqTriplets,S,L))
    ; true).

% ----------------------------
% DELAY + FORMATTED PRINTING
% ----------------------------

vessel_delay((V, TInActual, _), Delay) :-
    vessel(V, TIn, _, _, _),
    (TInActual > TIn -> Delay is TInActual - TIn ; Delay is 0).

% PRINT ONE ENTRY IN THE ORDER YOU REQUESTED:
% IMO: TIn TInActual Tout ToutActual TUnload TLoad Delay
print_vessel_delay((V, TInActual, ToutActual)) :-
    vessel(V, TIn, Tout, TUnload, TLoad),
    vessel_delay((V, TInActual, ToutActual), Delay),
    format('~w: TIn=~w, TInActual=~w, Tout=~w, ToutActual=~w, TUnload=~w, TLoad=~w, Delay=~w~n',
        [V, TIn, TInActual, Tout, ToutActual, TUnload, TLoad, Delay]).

show_seq_with_delays([]) :-
    writeln('Sequence is empty; nothing to show.').

show_seq_with_delays(SeqTriplets) :-
    writeln('Per-vessel details:'),
    writeln('--------------------------------'),
    maplist(print_vessel_delay, SeqTriplets),
    writeln('--------------------------------'),
    sum_delays(SeqTriplets, TotalDelay),
    format('Total delay: ~w~n', [TotalDelay]).

% =======================================================
% --- ADAPTATION FOR MULTIPLE CRANES ---
% =======================================================

% -------------------------------------------------------------------
%   1. Core Scheduling Logic (with "Least Busy" strategy)
% -------------------------------------------------------------------

generate_schedule_for_sequence(VesselSequence, CraneList, StaffList, FinalSchedule, TotalDelay, FinalAllocation) :-
    length(CraneList, NumCranes),
    length(StaffList, NumStaff),
    AvailableResources is min(NumCranes, NumStaff),
    length(Timelines, AvailableResources),
    maplist(=(0), Timelines),
    schedule_vessels(VesselSequence, Timelines, [], TempSchedule, [], TempAllocation),
    reverse(TempSchedule, FinalSchedule),
    reverse(TempAllocation, FinalAllocation),
    sum_delays(FinalSchedule, TotalDelay).

schedule_vessels([], _, FinalSchedule, FinalSchedule, FinalAllocation, FinalAllocation).
schedule_vessels([V|Vs], Timelines, AccSchedule, FinalSchedule, AccAllocation, FinalAllocation) :-
    vessel(V, TIn, _, TUnload, TLoad),
    OperationTime is TUnload + TLoad,
    find_best_timeline(OperationTime, TIn, Timelines, TimelineIndex, TInActual, TEndActual),
    nth1(TimelineIndex, Timelines, _, TempTimelines),
    nth1(TimelineIndex, NewTimelines, TEndActual, TempTimelines),
    NewAccSchedule = [(V, TInActual, TEndActual)|AccSchedule],
    NewAccAllocation = [V-crane(TimelineIndex)|AccAllocation],
    schedule_vessels(Vs, NewTimelines, NewAccSchedule, FinalSchedule, NewAccAllocation, FinalAllocation).

% "Least Busy" crane strategy for better load balancing.
find_best_timeline(OperationTime, TIn, Timelines, BestIndex, BestTInActual, BestTEndActual) :-
    findall(
        (LastEndTime, StartTime)-Index-EndTime,
        (   nth1(Index, Timelines, LastEndTime),
            StartTime is max(TIn, LastEndTime + 1),
            EndTime is StartTime + OperationTime - 1
        ),
        PossibleSlots
    ),
    keysort(PossibleSlots, [_-BestIndex-BestTEndActual|_]),
    member((_, BestTInActual)-BestIndex-BestTEndActual, PossibleSlots).

% -------------------------------------------------------------------
%   2. Reporting Predicates
% -------------------------------------------------------------------

% Calculates the total operational hours for all cranes in a schedule.
calculate_total_crane_hours(Schedule, TotalCraneHours) :-
    findall(
        OpTime,
        (   member((V, _, _), Schedule),
            vessel(V, _, _, TUnload, TLoad),
            OpTime is TUnload + TLoad
        ),
        OpTimes
    ),
    sum_list(OpTimes, TotalCraneHours).

show_crane_timeline_and_utilization(Schedule, Allocations) :-
    writeln('--- Crane Activity and Utilization ---'),
    findall(
        CraneIndex-VesselInfo,
        (   member(V-crane(CraneIndex), Allocations),
            member((V, TIn, TOut), Schedule),
            vessel(V, _, _, TUnload, TLoad),
            OpTime is TUnload + TLoad,
            VesselInfo = V/TIn/TOut/OpTime
        ),
        GroupedByCrane
    ),
    keysort(GroupedByCrane, SortedGroups),
    group_pairs_by_key(SortedGroups, Timelines),

    % Print the detailed report for each crane.
    forall(member(CraneID-Vessels, Timelines), (
        % Calculate total hours worked by this specific crane
        findall(OpTime, member(_/_/_/OpTime, Vessels), HoursList),
        sum_list(HoursList, TotalHours),
        Utilization is round((TotalHours / 24) * 100),
        format('Crane ~w: (Worked: ~w hrs, Utilization: ~w%%)~n', [CraneID, TotalHours, Utilization]),
        write('  Timeline: '),
        forall(member(V/TIn/TOut/_, Vessels),
            format('[~w from H~w to H~w] ', [V, TIn, TOut])
        ),
        nl
    )).

% -------------------------------------------------------------------
%   3. Analysis Predicate
% -------------------------------------------------------------------

start_analysis(Dock, StaffList, CraneList) :-
    writeln('Executing resource-aware scheduling analysis...'), nl,
    write('=================================================='), nl,
    write('         VESSEL SCHEDULING ANALYSIS             '), nl,
    write('=================================================='), nl,

    % --- Step 1: Run single-crane brute-force to find the optimal sequence ---
    (
        obtain_seq_shortest_delay_bruteforce_v2(Dock, StaffList, ['SingleCrane'], SingleCraneSchedule, SingleCraneDelay) ->
            maplist(arg(1), SingleCraneSchedule, VesselSequence),
            nl, writeln('--- SCENARIO 1: SINGLE-CRANE STRATEGY (OPTIMAL SEQUENCE) ---'),
            show_seq_with_delays(SingleCraneSchedule)
        ;
            writeln('Brute-force (V2) failed to find a sequence. Aborting.'),
            !, fail
    ),

    % --- Step 2: Schedule the optimal sequence using the ACTUAL available resources ---
    nl, writeln('--- SCENARIO 2: MULTI-CRANE STRATEGY (WITH AVAILABLE RESOURCES) ---'),
    length(StaffList, NumStaff),
    length(CraneList, NumCranes),
    format('Scheduling with Dock: ~w, Staff: ~w, Cranes: ~w~n', [Dock, NumStaff, NumCranes]),
    format('Using Optimal Sequence: ~w~n', [VesselSequence]),

    generate_schedule_for_sequence(VesselSequence, CraneList, StaffList, MultiCraneSchedule, MultiCraneDelay, CraneAllocation),

    show_seq_with_delays(MultiCraneSchedule),
    show_crane_timeline_and_utilization(MultiCraneSchedule, CraneAllocation),

    % --- Step 3: Display Comparison Summary Metrics ---
    nl, writeln('--- COMPARISON SUMMARY METRICS ---'),
    calculate_total_crane_hours(SingleCraneSchedule, SCHours),
    calculate_total_crane_hours(MultiCraneSchedule, MCHours),

    writeln('---------------------------------------------------------'),
    format('| Metric                  | Single-Crane | Multi-Crane (~w) |~n', [NumCranes]),
    writeln('---------------------------------------------------------'),
    format('| Total Delay (hours)     |~t~12w |~t~16w |~n', [SingleCraneDelay, MultiCraneDelay]),
    format('| Total Crane-Hours Used  |~t~12w |~t~16w |~n', [SCHours, MCHours]),
    writeln('---------------------------------------------------------'),

    write('=================================================='), nl,
    !.

obtain_seq_shortest_delay_bruteforce_v2(Dock, StaffList, CraneList,
                                        SeqBetterTriplets, SShortestDelay) :-
    get_time(Ti),

    % Step 1: Save the input values before they are lost to backtracking.
    nb_setval(bruteforce_dock, Dock),
    nb_setval(bruteforce_staff, StaffList),
    nb_setval(bruteforce_cranes, CraneList),

    % Step 2: Call your original helper predicate. This predicate causes
    % backtracking, which would normally make us "forget" the values.
    (obtain_seq_shortest_delay_bruteforce1 ; true),

    % Step 3: The loop is done. Now, retrieve the saved values.
    nb_getval(bruteforce_dock, SavedDock),
    nb_getval(bruteforce_staff, SavedStaff),
    nb_getval(bruteforce_cranes, SavedCranes),

    % Step 4: Retract the final result from the loop.
    retract(shortest_delay(SeqBetterTriplets, SShortestDelay, _)),

    get_time(Tf),
    T is Tf-Ti,
    nl,
    write('========================================'), nl,
    write('    BRUTE FORCE ALGORITHM RESULTS (V2)    '), nl,
    write('========================================'), nl,
    % Step 5: Print the retrieved values. They will now be correct.
    format('Assigned Dock: ~w~n', [SavedDock]),
    format('Assigned Staff: ~w~n', [SavedStaff]),
    format('Assigned Cranes: ~w~n', [SavedCranes]),
    nl,
    write('Best Sequence (Brute Force): '), write(SeqBetterTriplets), nl,
    write('Shortest Delay: '), write(SShortestDelay), nl,
    show_seq_with_delays(SeqBetterTriplets),
    write('Time to generate optimal solution: '), write(T), nl,
    write('========================================'), nl.