:- dynamic best_schedule/2.

% --- Base de conhecimento ---
% vessel(Name, ArrivalTime, DesiredDeparture, UnloadTime, LoadTime)
vessel(zeus, 2, 12, 8, 3).
vessel(poseidon, 6, 10, 4, 2).
vessel(marenostrum, 0, 10, 0, 1).
vessel(nautilus, 10, 20, 12, 2).
vessel(floating, 14, 23, 5, 2).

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
% Atualiza o melhor plano: guarda o primeiro plano válido como baseline
% e substitui apenas quando encontra um plano com delay menor.
update_best(Plan, Delay) :-
    ( best_schedule(CurrentPlan, CurrentDelay) ->
        ( Delay < CurrentDelay ->
            retractall(best_schedule(_, _)),
            asserta(best_schedule(Plan, Delay))
        ; true
        )
    ; % não existia melhor ainda -> aceita o primeiro
        asserta(best_schedule(Plan, Delay))
    ).

% -------------------------------------------------------------------
% helper: encontra o navio com menor tempo de chegada numa lista
earliest_in_subset([V], V).
earliest_in_subset([V|Vs], Earliest) :-
    vessel(V, ArrivalV, _, _, _),
    earliest_in_subset(Vs, EarV),
    vessel(EarV, ArrivalEar, _, _, _),
    (ArrivalV =< ArrivalEar -> Earliest = V ; Earliest = EarV).

% -------------------------------------------------------------------
% Gera todos os subconjuntos possíveis de uma lista
subset_list([], []).
subset_list([E|Tail], [E|NTail]) :- subset_list(Tail, NTail).
subset_list([_|Tail], NTail) :- subset_list(Tail, NTail).

% -------------------------------------------------------------------
% helper: encontra o navio mais cedo no conjunto total de vessels
global_earliest(Global) :-
    findall(Arr-V, vessel(V, Arr, _, _, _), Pairs),
    keysort(Pairs, Sorted),
    Sorted = [ _-Global | _ ].

% testa apenas permutações que começam pelo navio mais cedo do subconjunto
% Para cada subconjunto, exige que a sequência comece pelo navio mais cedo desse subconjunto
% Além disso exige que o subconjunto contenha o navio que chega primeiro entre todos
% (impede planos que apenas usem navios que chegam mais tarde)

test_all_sequences(Vessels) :-
    % Vessels deve ser lista não-vazia
    Vessels = [_|_],
    global_earliest(GlobalEarliest),
    % gerar subconjuntos
    subset_list(Vessels, Subset),
    % Subset não-vazio
    Subset = [_|_],
    % deve incluir o navio globalmente mais cedo
    member(GlobalEarliest, Subset),
    earliest_in_subset(Subset, SubEarliest),
    permutation(Subset, Seq),
    Seq = [First|_],
    % exige que a sequência comece pelo mais cedo do subconjunto
    First = SubEarliest,
    ( sequence_times(Seq, 0, Plan) ->
        total_delay(Plan, Delay),
        update_best(Plan, Delay)
    ; true ),
    fail.
test_all_sequences(_).

% -------------------------------------------------------------------
find_best_schedule(BestSeq, BestDelay) :-
    retractall(best_schedule(_, _)),
    findall(V, vessel(V, _, _, _, _), Vessels),
    test_all_sequences(Vessels),
    ( best_schedule(BestSeq, BestDelay) -> true ; BestSeq = [], BestDelay = 0 ).

% -------------------------------------------------------------------
best_daily_schedule(Dock, Crane, Staff) :-
    find_best_schedule(BestPlan, BestDelay),
    ( BestPlan = [] ->
        format('--- Nenhum plano válido dentro de 24h ---~n')
    ;
        format('--- Melhor sequência encontrada até 24h ---~n'),
        print_schedule(BestPlan),
        length(BestPlan, N),
        format('Total de navios usados: ~w~n', [N]),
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
