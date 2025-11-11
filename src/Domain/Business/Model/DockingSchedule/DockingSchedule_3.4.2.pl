:- dynamic best_schedule/2.

% --- Base de conhecimento ---
% vessel(Name, ArrivalTime, DesiredDeparture, UnloadTime, LoadTime)
vessel(zeus, 2, 12, 8, 3).
vessel(poseidon, 6, 10, 2, 2).
vessel(marenostrum, 0, 10, 11, 2).
vessel(nautilus, 10, 20, 12, 2).
vessel(floating, 14, 23, 10, 2).

% -------------------------------------------------------------------
% Calcula tempos respeitando chegada, partida desejada e limite de 24h
sequence_times([], _, []).
sequence_times([V|Vs], PrevDep, [(V, Start, End, ActualDep)|Rest]) :-
    vessel(V, Arrival, DesiredDep, Unload, Load),
    Duration is Unload + Load,
    (Arrival > PrevDep -> Start = Arrival ; Start is PrevDep),
    End is Start + Duration,
    (End < DesiredDep -> ActualDep = DesiredDep ; ActualDep = End),
    ActualDep =< 24,                   % não ultrapassa o limite diário
    sequence_times(Vs, ActualDep, Rest).

% -------------------------------------------------------------------
% Calcula atraso (só se passar da hora desejada)
total_delay([], 0).
total_delay([(V, _, End, _)|Rest], Total) :-
    vessel(V, _, DesiredDep, _, _),
    (End > DesiredDep -> Delay is End - DesiredDep ; Delay is 0),
    total_delay(Rest, Sub),
    Total is Delay + Sub.

% -------------------------------------------------------------------
% Atualiza o melhor plano
update_best(Plan, Delay) :-
    best_schedule(_, CurrentBest),
    (Delay < CurrentBest ->
        retractall(best_schedule(_, _)),
        asserta(best_schedule(Plan, Delay))
    ; true).

% -------------------------------------------------------------------
% Gera todos os subconjuntos possíveis de uma lista
subset_list([], []).
subset_list([E|Tail], [E|NTail]) :- subset_list(Tail, NTail).
subset_list([_|Tail], NTail) :- subset_list(Tail, NTail).

% -------------------------------------------------------------------
% Testa todas as combinações e ordens possíveis (subsets + permutações)
test_all_sequences(Vessels) :-
    subset_list(Vessels, Subset),
    Subset \= [],
    permutation(Subset, Seq),
    ( sequence_times(Seq, 0, Plan) ->
        total_delay(Plan, Delay),
        update_best(Plan, Delay)
    ; true ),
    fail.
test_all_sequences(_).

% -------------------------------------------------------------------
find_best_schedule(BestSeq, BestDelay) :-
    retractall(best_schedule(_, _)),
    asserta(best_schedule([], 1_000_000)),
    findall(V, vessel(V, _, _, _, _), Vessels),
    test_all_sequences(Vessels),
    best_schedule(BestSeq, BestDelay).

% -------------------------------------------------------------------
best_daily_schedule(Dock, Crane, Staff) :-
    find_best_schedule(BestPlan, BestDelay),
    ( BestDelay =:= 1_000_000 ->
        format('--- Nenhum plano válido dentro de 24h ---~n')
    ;
        format('--- Melhor sequência encontrada até 24h ---~n'),
        print_schedule(BestPlan),
        length(BestPlan, N),
        format('Total de navios usados: ~w~n', [N]),
        (BestPlan = [(_,_,_,LastDep)|_] -> true ; LastDep = 0),
        format('Atraso total: ~w horas~n', [BestDelay]),
        format('Doca: ~w~nGuindaste: ~w~nStaff: ~w~n',
               [Dock, Crane, Staff])
    ).

% -------------------------------------------------------------------
print_schedule([]).
print_schedule([(V, Start, End, ActualDep)|Rest]) :-
    vessel(V, _, DesiredDep, _, _),
    (End > DesiredDep -> Delay is End - DesiredDep ; Delay is 0),
    format('  ~w: início ~w, fim ~w, partida real ~w, delay ~w~n',
           [V, Start, End, ActualDep, Delay]),
    print_schedule(Rest).
