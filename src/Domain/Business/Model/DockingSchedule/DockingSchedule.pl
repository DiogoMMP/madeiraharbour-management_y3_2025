% ==============================================================================
% DECLARAÇÕES E CONFIGURAÇÕES INICIAIS
% ==============================================================================

% Declaração de predicados dinâmicos para permitir a manipulação de factos em tempo de execução.
% shortest_delay/3: Guarda a melhor solução encontrada pelo Força Bruta.
% vessel/5: Representa os dados dos navios carregados do ficheiro de dados.
% best_multicrane_sol/3: Guarda a melhor solução para múltiplas gruas (se usado).
% current_best/5: Usado pelo algoritmo Greedy para guardar temporariamente o melhor candidato.
% ga_best_so_far/2: Guarda a melhor solução encontrada pelo Algoritmo Genético até ao momento.
% ga_conf/5: Guarda as configurações do AG (População, Probabilidades, Gerações, Tempo).
:- dynamic shortest_delay/3.
:- dynamic vessel/5.
:- dynamic best_multicrane_sol/3.
:- dynamic current_best/5.
:- dynamic ga_best_so_far/2.
:- dynamic ga_conf/5.

% Limpa quaisquer factos de navios ou configurações que possam ter sobrado de execuções anteriores.
:- retractall(vessel(_,_,_,_,_)).
:- retractall(ga_best_so_far(_,_)).
:- retractall(ga_conf(_,_,_,_,_)).

% Carrega os factos do ficheiro 'data.pl'.
% Certifica-te que este ficheiro existe na mesma diretoria.
:- consult('data.pl').

% ==============================================================================
% PREDICADOS AUXILIARES DE CÁLCULO DE TEMPO
% ==============================================================================

% calculate_vessel_timing(+Navio, +FimSeqAnterior, -TempoEspera, -TInicioReal, -TFimReal)
% Calcula os tempos operacionais de um navio com base no momento em que o anterior terminou.
%
% Argumentos:
%   Navio: O identificador do navio.
%   FimSeqAnterior: O tempo em que a operação do navio anterior terminou.
%   TempoEspera: Tempo de espera calculado (Atraso).
%   TInicioReal: Tempo real de início da operação.
%   TFimReal: Tempo real de fim da operação.
calculate_vessel_timing(Vessel, EndPrevSeq, WaitTime, TInActual, ToutActual) :-
    vessel(Vessel, TIn, _, TUnload, TLoad),
    % 1. Calcula TInActual: É o máximo entre a chegada (TIn) e quando o cais fica livre (EndPrevSeq + 1).
    ( (TIn > EndPrevSeq,!, TInActual is TIn)
    ;   TInActual is EndPrevSeq+1 ),
    % 2. Calcula ToutActual: Início + Duração da descarga e carga.
    ToutActual is TInActual + TUnload + TLoad - 1,
    % 3. Restrição Hard: Verifica se a operação termina dentro do dia (<= 24h).
    ToutActual =< 24,
    % 4. Calcula WaitTime (Delay): Diferença entre quando começou e quando chegou.
    (TInActual > TIn -> WaitTime is TInActual - TIn ; WaitTime is 0).

% ==============================================================================
% TEMPORIZAÇÃO DE SEQUÊNCIA (Usado pelo Brute Force)
% ==============================================================================

% sequence_temporization(+ListaNavios, -SequenciaComTempos)
% Recebe uma lista de navios (uma permutação) e calcula os tempos para toda a sequência.
sequence_temporization(LV, SeqTriplets):-
    sequence_temporization1(0, LV, SeqTriplets).

% Caso Recursivo: Sucesso
% O navio cabe no tempo (ToutActual <= 24). Adiciona à lista final e continua.
sequence_temporization1(EndPrevSeq,[V|LV],[(V,TInActual,ToutActual)|SeqTriplets]):-
    vessel(V,TIn,_,TUnload,TLoad),
    ( (TIn > EndPrevSeq,!, TInActual is TIn)
    ;   TInActual is EndPrevSeq+1 ),
    ToutActual is TInActual + TUnload + TLoad - 1,
    ToutActual =< 24,
    sequence_temporization1(ToutActual,LV,SeqTriplets).

% Caso Recursivo: Falha (Descarte)
% O navio excede as 24h. É ignorado na sequência final (simulação de "não atendido").
sequence_temporization1(EndPrevSeq,[V|LV],SeqTriplets):-
    vessel(V,TIn,_,TUnload,TLoad),
    ( (TIn > EndPrevSeq,!, TInActual is TIn)
    ;   TInActual is EndPrevSeq+1 ),
    ToutActual is TInActual + TUnload + TLoad - 1,
    ToutActual > 24, !,
    sequence_temporization1(EndPrevSeq,LV,SeqTriplets).

% Caso Base: Lista vazia.
sequence_temporization1(_,[],[]).

% ==============================================================================
% ALGORITMO GREEDY (GULOSO) - Lógica de Seleção
% ==============================================================================

% find_best_greedy_vessel(+ListaNavios, +FimAnterior, -MelhorNavio, -InicioMelhor, -FimMelhor)
% Percorre a lista de navios disponíveis e escolhe o "melhor" para ser processado a seguir.
%
% Estratégia de Decisão:
% 1. Prioridade Máxima: Tempo de Chegada (FIFO). Quem chegou primeiro tem prioridade.
% 2. Desempate: Duração da Operação (SPT). Se chegaram à mesma hora, atende o mais rápido.
%
% Implementação: Utiliza um "Failure Driven Loop" (Ciclo de Falha) com assert/retract
% para evitar recursão pesada e uso excessivo de memória na seleção.
find_best_greedy_vessel(LV, EndPrevSeq, BestVessel, BestTIn, BestTout) :-
    % Inicializa o "melhor atual" com valores dummy (pior cenário possível).
    asserta(current_best(none, 99999, 99999, 0, 0)),
    (
        % Itera sobre cada navio da lista
        member(V, LV),

        % Tenta calcular os tempos
        calculate_vessel_timing(V, EndPrevSeq, _Wait, Start, End),
        vessel(V, TIn, _, TUnload, TLoad),
        Duration is TUnload + TLoad,

        % Recupera o melhor encontrado até agora
        current_best(_, BestTInSoFar, BestDurationSoFar, _, _),

        % --- LÓGICA DE DECISÃO ---
        (
            % Caso 1: O navio atual chegou ANTES do melhor registado.
            TIn < BestTInSoFar
        ;
            % Caso 2: Chegou à mesma hora, mas é mais rápido a processar.
            (TIn =:= BestTInSoFar, Duration < BestDurationSoFar)
        ),

        % Se for melhor, atualiza o facto dinâmico current_best
        retract(current_best(_, _, _, _, _)),
        asserta(current_best(V, TIn, Duration, Start, End)),

        % Força o backtracking para testar o próximo navio da lista
        fail
    ;
        % Quando terminar a lista, sucede.
        true
    ),
    % Recupera o vencedor final.
    retract(current_best(BestVessel, _, _, BestTIn, BestTout)),
    BestVessel \== none.

% sequence_greedy(-SequenciaTriplets)
% Ponto de entrada para o algoritmo Greedy.
sequence_greedy(SeqTriplets) :-
    findall(V, vessel(V, _, _, _, _), AllVessels),
    % Ordena a lista inicial por tempo de chegada para eficiência.
    findall(TIn-V, (member(V, AllVessels), vessel(V, TIn, _, _, _)), Pairs),
    keysort(Pairs, SortedPairs),
    findall(V, member(_-V, SortedPairs), SortedVessels),
    % Inicia a recursão.
    sequence_greedy_aux(0, SortedVessels, SeqTriplets).

% sequence_greedy_aux(+FimAnterior, +NaviosPendentes, -SequenciaFinal)
% Constrói a sequência passo a passo.
sequence_greedy_aux(EndPrevSeq, PendingVessels, FinalSeq) :-
    % Tenta encontrar o próximo melhor navio
    ( find_best_greedy_vessel(PendingVessels, EndPrevSeq, BestV, TInActual, ToutActual) ->

        % SUCESSO: Encontrou um navio.
        % 1. Remove-o da lista de pendentes.
        select(BestV, PendingVessels, RemainingVessels),

        % 2. Constrói a lista. IMPORTANTE: A construção acontece aqui para garantir
        % que só adicionamos elementos válidos e instanciados.
        FinalSeq = [(BestV, TInActual, ToutActual) | RestSeq],

        % 3. Chama recursivamente para o resto dos navios.
        sequence_greedy_aux(ToutActual, RemainingVessels, RestSeq)
    ;
        % FALHA: Nenhum dos navios restantes cabe no tempo (todos excedem 24h).
        % Termina a lista aqui.
        writeln('Info: Navios restantes ignorados por excederem 24h.'),
        FinalSeq = []
    ).

% ==============================================================================
% CÁLCULO DE DELAY E FORMATAÇÃO DE OUTPUT
% ==============================================================================

% obtain_seq_greedy_delay(-Sequencia, -DelayTotal)
% Wrapper que executa o Greedy e calcula o atraso total.
obtain_seq_greedy_delay(SeqTriplets, SShortestDelay) :-
    sequence_greedy(SeqTriplets),
    sum_delays(SeqTriplets, SShortestDelay), !.

% sum_delays(+Sequencia, -Soma)
% Soma os atrasos individuais de cada navio na sequência.
sum_delays([],0).
sum_delays([(V,TInActual,_)|LV],S):-
    vessel(V,TIn,_,_,_),
    number(TInActual),
    (TInActual > TIn -> SV is TInActual - TIn ; SV is 0),
    sum_delays(LV,SLV),
    S is SV + SLV.

% obtain_seq_shortest_delay(...)
% Ponto de entrada específico para correr o Greedy e mostrar resultados formatados.
obtain_seq_shortest_delay(Dock, StaffList, CraneList, SeqBetterTriplets, SShortestDelay):-
    get_time(Ti),
    obtain_seq_greedy_delay(SeqBetterTriplets, SShortestDelay),
    get_time(Tf),
    T is Tf-Ti,
    nl,
    write('========================================'), nl,
    write('      RESULTADOS ALGORITMO GREEDY       '), nl,
    write('========================================'), nl,
    format('Cais Atribuido: ~w~n', [Dock]),
    format('Equipa Atribuida: ~w~n', [StaffList]),
    format('Gruas Atribuidas: ~w~n', [CraneList]),
    nl,
    write('Sequencia Greedy: '), write(SeqBetterTriplets), nl,
    write('Atraso Greedy: '), write(SShortestDelay), nl,
    show_seq_with_delays(SeqBetterTriplets),
    write('Tempo de geracao (Greedy): '), write(T), nl,
    write('========================================'), nl,
    !.

% ==============================================================================
% ALGORITMO BRUTE FORCE (FORÇA BRUTA)
% ==============================================================================

% obtain_seq_shortest_delay_bruteforce(...)
% Ponto de entrada para o algoritmo exaustivo.
% Gera todas as permutações e encontra a ótima.
obtain_seq_shortest_delay_bruteforce(Dock, StaffList, CraneList, SeqBetterTriplets, SShortestDelay):-
    get_time(Ti),
    (obtain_seq_shortest_delay_bruteforce1 ; true),
    retract(shortest_delay(SeqBetterTriplets, SShortestDelay, _)),
    get_time(Tf),
    T is Tf-Ti,
    nl,
    write('========================================'), nl,
    write('    RESULTADOS ALGORITMO FORCA BRUTA    '), nl,
    write('========================================'), nl,
    format('Cais Atribuido: ~w~n', [Dock]),
    format('Equipa Atribuida: ~w~n', [StaffList]),
    format('Gruas Atribuidas: ~w~n', [CraneList]),
    nl,
    write('Melhor Sequencia (Forca Bruta): '), write(SeqBetterTriplets), nl,
    write('Menor Atraso: '), write(SShortestDelay), nl,
    show_seq_with_delays(SeqBetterTriplets),
    write('Tempo para solucao otima: '), write(T), nl,
    write('========================================'), nl.

% Loop interno do Brute Force
obtain_seq_shortest_delay_bruteforce1 :-
    % Inicializa o melhor delay com um valor muito alto.
    asserta(shortest_delay(_,100000,0)),
    findall(V, vessel(V,_,_,_,_), LV), !,
    % Gera todas as permutações possíveis da lista de navios.
    permutation(LV, SeqV),
    % Calcula os tempos para a permutação atual.
    sequence_temporization(SeqV, SeqTriplets),
    % Soma os atrasos.
    sum_delays(SeqTriplets, S),
    length(SeqTriplets, L),
    % Compara com o melhor encontrado até agora e atualiza se for melhor.
    compare_shortest_delay(SeqTriplets, S, L),
    % Força falha para tentar a próxima permutação.
    fail.

% Atualiza o shortest_delay se a nova solução for melhor (menor atraso).
compare_shortest_delay(SeqTriplets,S,L):-
    shortest_delay(_,SLower,LLower),
    ( (S < SLower) ->
        retract(shortest_delay(_,_,_)),
        asserta(shortest_delay(SeqTriplets,S,L))
    ; (S =:= SLower, L > LLower) ->
        retract(shortest_delay(_,_,_)),
        asserta(shortest_delay(SeqTriplets,S,L))
    ; true).

% ==============================================================================
% FUNÇÕES DE IMPRESSÃO E FORMATAÇÃO
% ==============================================================================

vessel_delay((V, TInActual, _), Delay) :-
    vessel(V, TIn, _, _, _),
    (TInActual > TIn -> Delay is TInActual - TIn ; Delay is 0).

print_vessel_delay((V, TInActual, ToutActual)) :-
    vessel(V, TIn, Tout, TUnload, TLoad),
    vessel_delay((V, TInActual, ToutActual), Delay),
    format('~w: TIn=~w, TInActual=~w, Tout=~w, ToutActual=~w, TUnload=~w, TLoad=~w, Delay=~w~n',
        [V, TIn, TInActual, Tout, ToutActual, TUnload, TLoad, Delay]).

show_seq_with_delays([]) :-
    writeln('A sequencia esta vazia.').

show_seq_with_delays(SeqTriplets) :-
    writeln('Detalhes por navio:'),
    writeln('--------------------------------'),
    maplist(print_vessel_delay, SeqTriplets),
    writeln('--------------------------------'),
    sum_delays(SeqTriplets, TotalDelay),
    format('Atraso Total: ~w~n', [TotalDelay]).

% ==============================================================================
% ADAPTAÇÃO PARA MÚLTIPLAS GRUAS (MULTI-CRANE SCHEDULING)
% ==============================================================================

% generate_schedule_for_sequence(...)
% Dada uma sequência de navios (já ordenada por tempo), distribui-os pelas gruas disponíveis.
% Utiliza a estratégia "Least Busy Crane" (atribui à grua que fica livre mais cedo).
generate_schedule_for_sequence(VesselSequence, CraneList, StaffList, FinalSchedule, TotalDelay, FinalAllocation) :-
    length(CraneList, NumCranes),
    length(StaffList, NumStaff),
    % O número de recursos ativos é o mínimo entre gruas e equipas disponíveis.
    AvailableResources is min(NumCranes, NumStaff),
    % Cria uma lista de "Timelines" (cronogramas) iniciados a 0 para cada recurso.
    length(Timelines, AvailableResources),
    maplist(=(0), Timelines),
    % Inicia a distribuição dos navios.
    schedule_vessels(VesselSequence, Timelines, [], TempSchedule, [], TempAllocation),
    reverse(TempSchedule, FinalSchedule),
    reverse(TempAllocation, FinalAllocation),
    sum_delays(FinalSchedule, TotalDelay).

% schedule_vessels: Distribuição recursiva dos navios pelas timelines.
schedule_vessels([], _, FinalSchedule, FinalSchedule, FinalAllocation, FinalAllocation).
schedule_vessels([V|Vs], Timelines, AccSchedule, FinalSchedule, AccAllocation, FinalAllocation) :-
    vessel(V, TIn, _, TUnload, TLoad),
    OperationTime is TUnload + TLoad,
    % Encontra a melhor timeline (grua) para este navio.
    find_best_timeline(OperationTime, TIn, Timelines, TimelineIndex, TInActual, TEndActual),
    % --- Verificar limite de 24h ---
    ( TEndActual =< 24 ->
        % Se couber nas 24h: Atualiza a timeline e adiciona ao agendamento
        nth1(TimelineIndex, Timelines, _, TempTimelines),
        nth1(TimelineIndex, NewTimelines, TEndActual, TempTimelines),
        NewAccSchedule = [(V, TInActual, TEndActual)|AccSchedule],
        NewAccAllocation = [V-crane(TimelineIndex)|AccAllocation],
        schedule_vessels(Vs, NewTimelines, NewAccSchedule, FinalSchedule, NewAccAllocation, FinalAllocation)
    ;
        % Se ultrapassar 24h: IGNORA este navio e continua para o próximo
        % (O navio não entra na lista FinalSchedule)
        schedule_vessels(Vs, Timelines, AccSchedule, FinalSchedule, AccAllocation, FinalAllocation)
    ).

% find_best_timeline: Encontra qual a grua que permite começar o trabalho mais cedo (Least Busy).
find_best_timeline(OperationTime, TIn, Timelines, BestIndex, BestTInActual, BestTEndActual) :-
    findall(
        (LastEndTime, StartTime)-Index-EndTime,
        (   nth1(Index, Timelines, LastEndTime),
            StartTime is max(TIn, LastEndTime + 1),
            EndTime is StartTime + OperationTime - 1
        ),
        PossibleSlots
    ),
    % Ordena para escolher a que termina mais cedo.
    keysort(PossibleSlots, [_-BestIndex-BestTEndActual|_]),
    member((_, BestTInActual)-BestIndex-BestTEndActual, PossibleSlots).

% ==============================================================================
% RELATÓRIOS E MÉTRICAS (MULTI-CRANE)
% ==============================================================================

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

% Novo predicado auxiliar para encontrar o momento final de toda a operação (Makespan).
% O Makespan é o tempo máximo que qualquer grua esteve ocupada.
get_schedule_makespan([], 0).
get_schedule_makespan(Schedule, Makespan) :-
    findall(TOut, member((_, _, TOut), Schedule), EndTimes),
    max_list(EndTimes, Makespan).

% Mostra o cronograma de cada grua e a sua taxa de utilização.
show_crane_timeline_and_utilization(Schedule, Allocations) :-
    writeln('--- Atividade das Gruas e Distribuicao de Carga ---'),
    
    % 1. Calcular o TOTAL de horas trabalhadas por TODAS as gruas juntas (Soma)
    calculate_total_crane_hours(Schedule, GrandTotalHours),
    (GrandTotalHours =:= 0 -> Denominator is 1 ; Denominator is GrandTotalHours), % Evitar divisão por zero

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

    % Imprime o relatório detalhado para cada grua.
    forall(member(CraneID-Vessels, Timelines), (
        findall(OpTime, member(_/_/_/OpTime, Vessels), HoursList),
        sum_list(HoursList, CraneHours),
            
        % Cálculo: (Horas desta Grua / Total de Horas de Todas as Gruas) * 100
        Utilization is round((CraneHours / Denominator) * 100),
            
        format('Grua ~w: (Trabalhou: ~w h, Carga: ~w%% das ~w h totais)~n', [CraneID, CraneHours, Utilization, Denominator]),
        write('  Cronograma: '),
        forall(member(V/TIn/TOut/_, Vessels),
            format('[~w das H~w as H~w] ', [V, TIn, TOut])
        ),
        nl
    )).

% ==============================================================================
% PREDICADOS PRINCIPAIS DE ANÁLISE (USER STORIES)
% ==============================================================================

% start_analysis(...)
% Executa a análise baseada no Brute Force (V2).
% 1. Calcula a sequência ótima para 1 grua (Brute Force).
% 2. Aplica essa sequência aos recursos reais disponíveis (Multi-Crane).
% 3. Compara as métricas.
start_analysis_bruteforce(Dock, StaffList, CraneList) :-
    writeln('Executing resource-aware scheduling analysis...'), nl,
    write('=================================================='), nl,
    write('      ANALISE DE ESCALONAMENTO DE NAVIOS          '), nl,
    write('=================================================='), nl,

    (
        obtain_seq_shortest_delay_bruteforce_v2(Dock, StaffList, ['SingleCrane'], SingleCraneSchedule, SingleCraneDelay) ->
            maplist(arg(1), SingleCraneSchedule, VesselSequence),
            nl, writeln('--- CENARIO 1: ESTRATEGIA GRUA-UNICA (SEQUENCIA OTIMA) ---'),
            show_seq_with_delays(SingleCraneSchedule)
        ;
            writeln('Forca Bruta falhou. A cancelar.'),
            !, fail
    ),

    nl, writeln('--- CENARIO 2: ESTRATEGIA MULTI-GRUA (COM RECURSOS DISPONIVEIS) ---'),
    length(StaffList, NumStaff),
    length(CraneList, NumCranes),
    format('A escalonar com Cais: ~w, Staff: ~w, Gruas: ~w~n', [Dock, NumStaff, NumCranes]),
    format('A usar Sequencia Otima: ~w~n', [VesselSequence]),

    generate_schedule_for_sequence(VesselSequence, CraneList, StaffList, MultiCraneSchedule, MultiCraneDelay, CraneAllocation),

    show_seq_with_delays(MultiCraneSchedule),
    show_crane_timeline_and_utilization(MultiCraneSchedule, CraneAllocation),

    nl, writeln('--- METRICAS DE COMPARACAO ---'),
    calculate_total_crane_hours(SingleCraneSchedule, SCHours),
    calculate_total_crane_hours(MultiCraneSchedule, MCHours),

    writeln('---------------------------------------------------------'),
    format('| Metrica                 | Grua-Unica   | Multi-Grua (~w)  |~n', [NumCranes]),
    writeln('---------------------------------------------------------'),
    format('| Atraso Total (horas)    |~t~12w |~t~16w |~n', [SingleCraneDelay, MultiCraneDelay]),
    format('| Horas-Grua Usadas       |~t~12w |~t~16w |~n', [SCHours, MCHours]),
    writeln('---------------------------------------------------------'),
    write('=================================================='), nl,
    !.

% obtain_seq_shortest_delay_bruteforce_v2:
% Versão melhorada que usa nb_setval/nb_getval para preservar os dados de input
% (Dock, Staff, Crane) através do backtracking do Brute Force.
obtain_seq_shortest_delay_bruteforce_v2(Dock, StaffList, CraneList, SeqBetterTriplets, SShortestDelay) :-
    get_time(Ti),
    nb_setval(bruteforce_dock, Dock),
    nb_setval(bruteforce_staff, StaffList),
    nb_setval(bruteforce_cranes, CraneList),
    (obtain_seq_shortest_delay_bruteforce1 ; true),
    nb_getval(bruteforce_dock, SavedDock),
    nb_getval(bruteforce_staff, SavedStaff),
    nb_getval(bruteforce_cranes, SavedCranes),
    retract(shortest_delay(SeqBetterTriplets, SShortestDelay, _)),
    get_time(Tf),
    T is Tf-Ti,
    nl,
    write('========================================'), nl,
    write('  RESULTADOS ALGORITMO FORCA BRUTA (V2) '), nl,
    write('========================================'), nl,
    format('Cais Atribuido: ~w~n', [SavedDock]),
    format('Equipa Atribuida: ~w~n', [SavedStaff]),
    format('Gruas Atribuidas: ~w~n', [SavedCranes]),
    nl,
    write('Melhor Sequencia (Forca Bruta): '), write(SeqBetterTriplets), nl,
    write('Menor Atraso: '), write(SShortestDelay), nl,
    show_seq_with_delays(SeqBetterTriplets),
    write('Tempo para solucao otima: '), write(T), nl,
    write('========================================'), nl.

% start_analysis_greedy(...)
% Executa a análise baseada no algoritmo Greedy (Heurístico).
% Útil para grandes volumes de dados onde o Brute Force é lento.
% 1. Calcula a sequência Greedy para 1 grua.
% 2. Aplica essa sequência aos recursos reais (Multi-Crane).
% 3. Compara as métricas.
start_analysis_greedy(Dock, StaffList, CraneList) :-
    writeln('A executar analise GREEDY com recursos reais...'), nl,
    write('=================================================='), nl,
    write('    ANALISE DE ESCALONAMENTO DE NAVIOS (GREEDY)   '), nl,
    write('=================================================='), nl,

    % --- Passo 1: Obter a sequência Greedy (Single Crane) ---
    get_time(Ti),
    ( obtain_seq_greedy_delay(GreedySchedule, GreedyDelay) ->
        get_time(Tf),
        T is Tf - Ti,
        maplist(arg(1), GreedySchedule, VesselSequence),
        nl, writeln('--- CENARIO 1: ESTRATEGIA GRUA-UNICA (SEQUENCIA GREEDY) ---'),
        format('Tempo para gerar sequencia greedy: ~w segundos~n', [T]),
        show_seq_with_delays(GreedySchedule)
    ;
        writeln('ERRO: O predicado obtain_seq_greedy_delay falhou.'),
        !, fail
    ),

    % --- Passo 2: Escalonar com Múltiplas Gruas ---
    nl, writeln('--- CENARIO 2: ESTRATEGIA MULTI-GRUA (COM RECURSOS DISPONIVEIS) ---'),
    length(StaffList, NumStaff),
    length(CraneList, NumCranes),
    format('A escalonar com Cais: ~w, Staff: ~w, Gruas: ~w~n', [Dock, NumStaff, NumCranes]),

    generate_schedule_for_sequence(VesselSequence, CraneList, StaffList, MultiCraneSchedule, MultiCraneDelay, CraneAllocation),

    show_seq_with_delays(MultiCraneSchedule),
    show_crane_timeline_and_utilization(MultiCraneSchedule, CraneAllocation),

    % --- Passo 3: Comparação ---
    nl, writeln('--- METRICAS DE COMPARACAO (BASE GREEDY) ---'),
    calculate_total_crane_hours(GreedySchedule, SCHours),
    calculate_total_crane_hours(MultiCraneSchedule, MCHours),

    writeln('---------------------------------------------------------'),
    format('| Metrica                 | Grua-Unica   | Multi-Grua (~w)  |~n', [NumCranes]),
    writeln('---------------------------------------------------------'),
    format('| Atraso Total (horas)    |~t~12w |~t~16w |~n', [GreedyDelay, MultiCraneDelay]),
    format('| Horas-Grua Usadas       |~t~12w |~t~16w |~n', [SCHours, MCHours]),
    writeln('---------------------------------------------------------'),
    write('=================================================='), nl,
    !.

% ==============================================================================
% IMPLEMENTAÇÃO DO ALGORITMO GENÉTICO
% ==============================================================================

% --- Inicialização ---
% Gera a população inicial de soluções.
% Cada indivíduo é uma permutação aleatória da lista de navios.
generate_initial_population(PopSize, Population) :-
    findall(V, vessel(V,_,_,_,_), VesselList),
    length(VesselList, _),
    generate_population_loop(PopSize, VesselList, Population).

generate_population_loop(0, _, []) :- !.
generate_population_loop(N, VesselList, [Individual|Rest]) :-
    N > 0,
    random_permutation(VesselList, Individual), % Cria uma sequência aleatória
    N1 is N - 1,
    generate_population_loop(N1, VesselList, Rest).

% --- Avaliação (Fitness Sensível aos Recursos) ---
% Avalia a qualidade de cada indivíduo (sequência de navios).
% O critério de qualidade (fitness) é o atraso total.
evaluate_population([], _, _, []).
evaluate_population([Ind|Rest], StaffList, CraneList, [Ind*TotalScore|RestEvaluated]) :-
    % Gera o horário. Graças à correção acima, navios > 24h não estarão no FinalSchedule.
    generate_schedule_for_sequence(Ind, CraneList, StaffList, FinalSchedule, ScheduleDelay, _),
    % Calcular Penalização
    length(Ind, TotalVessels),              % Total de navios que queríamos agendar
    length(FinalSchedule, ScheduledVessels),% Total de navios que realmente couberam
    MissedCount is TotalVessels - ScheduledVessels,
    % Penalização: 10000 horas por cada navio deixado para trás.
    % Isto garante que o AG prefira sempre agendar mais navios, mesmo com algum atraso.
    Penalty is MissedCount * 10000,
    TotalScore is ScheduleDelay + Penalty,
    evaluate_population(Rest, StaffList, CraneList, RestEvaluated).

% --- Cruzamento (Order 1 Crossover - OX1) ---
% Aplica o operador de cruzamento à população para gerar descendentes.
crossover_population([], _, []).
crossover_population([Ind], _, [Ind]).
crossover_population([Ind1, Ind2 | Rest], ProbCross, [NInd1, NInd2 | RestNew]) :-
    random(0.0, 1.0, R),
    (R =< ProbCross ->
        length(Ind1, Len),
        random(1, Len, P1),
        random(1, Len, P2),
        MinP is min(P1, P2),
        MaxP is max(P1, P2),
        ox1_crossover(Ind1, Ind2, MinP, MaxP, NInd1),
        ox1_crossover(Ind2, Ind1, MinP, MaxP, NInd2)
    ;
        NInd1 = Ind1,
        NInd2 = Ind2
    ),
    crossover_population(Rest, ProbCross, RestNew).

% Implementação do Cruzamento de Ordem 1 (OX1).
% Este método é específico para problemas de permutação (como sequenciação),
% pois evita a criação de navios duplicados ou em falta no cromossoma filho.
ox1_crossover(P1, P2, Cut1, Cut2, Child) :-
    sublist_indices(P1, Cut1, Cut2, SubTour),      % 1. Extrai sub-sequência do Pai 1
    rotate_list(P2, Cut2, RotatedP2),              % 2. Reordena o Pai 2 para começar após o segundo corte
    subtract(RotatedP2, SubTour, CleanedP2),       % 3. Remove do Pai 2 os elementos que já estão na sub-sequência
    fill_child(CleanedP2, SubTour, Cut1, 1, Child). % 4. Preenche o filho com a sub-sequência e o resto do Pai 2

% Extrai uma sub-lista baseada nos índices de início e fim.
sublist_indices(List, Start, End, Sub) :-
    findall(X, (between(Start, End, I), nth1(I, List, X)), Sub).

% Roda a lista para que comece a partir da posição K (para facilitar o preenchimento circular).
rotate_list(List, K, Rotated) :-
    append(Front, Back, List),
    length(Front, K),
    append(Back, Front, Rotated).

% Preenche o cromossoma filho, inserindo a sub-sequência fixa na posição correta
% e preenchendo os restantes espaços com os genes ordenados do segundo pai.
fill_child(Remaining, SubTour, Cut1, Index, [H|T]) :-
    length(SubTour, LengthSub),
    (Index >= Cut1, Index < Cut1 + LengthSub ->
        % Se estivermos dentro da zona de corte, usamos os genes da SubTour (Pai 1)
        SubIndex is Index - Cut1 + 1,
        nth1(SubIndex, SubTour, H),
        NewRemaining = Remaining
    ;
        % Fora da zona de corte, usamos os genes restantes (Pai 2)
        Remaining = [H|NewRemaining]
    ),
    NextIndex is Index + 1,
    fill_child(NewRemaining, SubTour, Cut1, NextIndex, T).
fill_child([], _, _, _, []).

% --- Mutação (Swap Mutation) ---
% Introduz diversidade na população trocando aleatoriamente a posição de dois navios.
mutate_population([], _, []).
mutate_population([Ind|Rest], ProbMut, [NInd|RestNew]) :-
    random(0.0, 1.0, R),
    (R =< ProbMut ->
        swap_mutation(Ind, NInd)
    ;
        NInd = Ind
    ),
    mutate_population(Rest, ProbMut, RestNew).

% Troca dois genes (navios) em posições aleatórias distintas.
swap_mutation(Ind, NInd) :-
    length(Ind, Len),
    random(1, Len, I1),
    random(1, Len, I2),
    I1 \= I2,
    nth1(I1, Ind, Val1),
    nth1(I2, Ind, Val2),
    replace_nth(Ind, I1, Val2, Temp),      % Coloca valor 2 na posição 1
    replace_nth(Temp, I2, Val1, NInd), !.  % Coloca valor 1 na posição 2
swap_mutation(Ind, Ind).

% Predicado auxiliar para substituir elemento no índice N.
replace_nth([_|T], 1, X, [X|T]).
replace_nth([H|T], I, X, [H|R]) :- I > 1, I1 is I - 1, replace_nth(T, I1, X, R).

% --- Seleção Avançada (Elitismo + Probabilística) ---
% Seleciona quem passa para a próxima geração combinando pais e filhos.
select_survivors(OldPopEvaluated, NewPopEvaluated, PopSize, NextGen) :-
    append(OldPopEvaluated, NewPopEvaluated, Combined),
    sort(2, @=<, Combined, Sorted),             % Ordena por atraso (menor é melhor)
    remove_duplicates_on_ind(Sorted, UniqueSorted), % Remove soluções duplicadas para manter diversidade
    
    % 1. Elitismo: Mantém os top 20% melhores indivíduos garantidamente.
    ElitismCount is max(1, round(PopSize * 0.2)),
    extract_top_n(UniqueSorted, ElitismCount, Elites, RestCandidates),
    
    % 2. Seleção Probabilística: Preenche o resto da população sorteando
    % entre os restantes candidatos (para evitar convergência prematura).
    RemainingSlots is PopSize - ElitismCount,
    probabilistic_selection(RestCandidates, RemainingSlots, SelectedRest),
    
    append(Elites, SelectedRest, NextGenRaw),
    maplist(extract_ind, NextGenRaw, NextGen).

% Remove duplicados baseando-se apenas na sequência (ignora o valor do fitness na comparação).
remove_duplicates_on_ind([], []).
remove_duplicates_on_ind([Ind*Val|T], [Ind*Val|Result]) :-
    remove_dup_aux(Ind, T, CleanedT),
    remove_duplicates_on_ind(CleanedT, Result).

remove_dup_aux(_, [], []).
remove_dup_aux(Ind, [Ind*_|T], Result) :- !, remove_dup_aux(Ind, T, Result).
remove_dup_aux(Ind, [H|T], [H|Result]) :- remove_dup_aux(Ind, T, Result).

% Extrai os primeiros N elementos da lista.
extract_top_n(List, 0, [], List) :- !.
extract_top_n([H|T], N, [H|Elites], Rest) :-
    N > 0, N1 is N - 1,
    extract_top_n(T, N1, Elites, Rest).
extract_top_n([], _, [], []).

% Seleciona N indivíduos introduzindo um fator aleatório no seu peso.
probabilistic_selection(Candidates, N, Selected) :-
    maplist(add_random_weight, Candidates, Weighted),
    sort(2, @=<, Weighted, SortedWeighted),
    extract_top_n_weighted(SortedWeighted, N, Selected).

% Adiciona um peso aleatório ao valor real (Fitness * Random(0,1)).
add_random_weight(Ind*Val, Ind*Val-WeightedScore) :-
    random(0.0, 1.0, R),
    WeightedScore is Val * R.

extract_top_n_weighted(List, N, Result) :-
    length(List, Len),
    Limit is min(Len, N),
    extract_first_k(List, Limit, Result).

extract_first_k(_, 0, []).
extract_first_k([Item-_|T], K, [Item|Rest]) :- K > 0, K1 is K - 1, extract_first_k(T, K1, Rest).

extract_ind(Ind*_, Ind).

% --- Ciclo Principal de Evolução ---
% Controla o fluxo das gerações até atingir um critério de paragem.
run_genetic_algorithm(StaffList, CraneList, BestInd, BestDelay) :-
    ga_conf(PopSize, ProbCross, ProbMut, MaxGen, TimeLimit),
    get_time(StartTime),
    
    write('GA: A gerar populacao inicial...'), nl,
    generate_initial_population(PopSize, Population),
    evaluate_population(Population, StaffList, CraneList, PopEvaluated),
    
    % Inicializa a melhor solução encontrada até agora
    sort(2, @=<, PopEvaluated, [BestIndStart*BestDelayStart|_]),
    retractall(ga_best_so_far(_,_)),
    assert(ga_best_so_far(BestIndStart, BestDelayStart)),

    write('GA: A iniciar evolucao...'), nl,
    evolve(1, MaxGen, Population, PopEvaluated, StaffList, CraneList, ProbCross, ProbMut, StartTime, TimeLimit, BestInd, BestDelay).

% Critério de Paragem 1: Número Máximo de Gerações atingido.
evolve(Gen, MaxGen, _, _, _, _, _, _, _, _, BestInd, BestVal) :-
    Gen > MaxGen, !,
    ga_best_so_far(BestInd, BestVal),
    format('GA: Maximo de geracoes (~w) atingido.~n', [MaxGen]).

% Critério de Paragem 2: Limite de Tempo excedido.
evolve(Gen, _, _, _, _, _, _, _, StartTime, TimeLimit, BestInd, BestVal) :-
    get_time(Now),
    Elapsed is Now - StartTime,
    Elapsed > TimeLimit, !,
    ga_best_so_far(BestInd, BestVal),
    format('GA: Limite de tempo (~w s) atingido na geracao ~w.~n', [TimeLimit, Gen]).

% Passo Recursivo da Evolução
evolve(Gen, MaxGen, Population, PopEvaluated, StaffList, CraneList, ProbCross, ProbMut, StartTime, TimeLimit, FinalBestInd, FinalBestVal) :-
    random_permutation(Population, ShuffledPop),
    
    % 1. Cruzamento e Mutação
    crossover_population(ShuffledPop, ProbCross, Offspring),
    mutate_population(Offspring, ProbMut, MutatedOffspring),
    
    % 2. Avaliação dos Descendentes
    evaluate_population(MutatedOffspring, StaffList, CraneList, OffspringEvaluated),
    
    % 3. Atualização da Melhor Solução Global (Observador)
    sort(2, @=<, OffspringEvaluated, [GenBestInd*GenBestVal|_]),
    ga_best_so_far(_, GlobalBestVal),
    (GenBestVal < GlobalBestVal ->
        retract(ga_best_so_far(_,_)),
        assert(ga_best_so_far(GenBestInd, GenBestVal)),
        format('GA: Nova melhor solucao na Gen ~w: Atraso ~w~n', [Gen, GenBestVal])
    ;
        true
    ),
    
    % 4. Seleção para a Próxima Geração
    length(Population, PopSize),
    select_survivors(PopEvaluated, OffspringEvaluated, PopSize, NextGenPop),
    
    % 5. Recursão para a próxima geração
    evaluate_population(NextGenPop, StaffList, CraneList, NextGenEvaluated),
    NextGen is Gen + 1,
    evolve(NextGen, MaxGen, NextGenPop, NextGenEvaluated, StaffList, CraneList, ProbCross, ProbMut, StartTime, TimeLimit, FinalBestInd, FinalBestVal).

% ==============================================================================
% INTERFACE DE UTILIZADOR
% ==============================================================================

start_analysis_genetic(Dock, StaffList, CraneList, PopSize, MaxGen, TimeLimit) :-
    retractall(ga_conf(_,_,_,_,_)),
    assert(ga_conf(PopSize, 0.7, 0.1, MaxGen, TimeLimit)), 
    
    writeln('=================================================='), nl,
    writeln('       ANALISE DE ESCALONAMENTO DE NAVIOS (AG)    '), nl,
    writeln('=================================================='), nl,
    length(StaffList, NumStaff),
    length(CraneList, NumCranes),
    format('Contexto: Cais ~w | Staff: ~w | Gruas: ~w~n', [Dock, NumStaff, NumCranes]),
    format('Parametros: PopSize=~w, MaxGen=~w, TimeLimit=~w s~n', [PopSize, MaxGen, TimeLimit]),
    nl,

    get_time(Ti),
    % O GA devolve o 'BestFitness' (que inclui a penalização de 10000), mas nós
    % só queremos a 'BestSequence'. O atraso real calculamos a seguir.
    run_genetic_algorithm(StaffList, CraneList, BestSequence, _BestFitness),
    get_time(Tf),
    TotalTime is Tf - Ti,

    % Recalcular o cenário real (sem penalizações artificiais) para apresentar ao utilizador
    generate_schedule_for_sequence(BestSequence, CraneList, StaffList, FullSchedule, RealFinalDelay, CraneAllocation),
    
    nl, writeln('--- SOLUCAO GENETICA OTIMIZADA ---'),
    format('Tempo de Computacao: ~2f segundos~n', [TotalTime]),
    % CORREÇÃO: Mostramos o 'RealFinalDelay' e não o Fitness interno.
    format('Melhor Atraso Total Encontrado: ~w~n', [RealFinalDelay]),
    nl,
    show_seq_with_delays(FullSchedule),
    show_crane_timeline_and_utilization(FullSchedule, CraneAllocation),
    
    nl, writeln('--- METRICAS DE RESUMO (ALGORITMO GENETICO) ---'),
    calculate_total_crane_hours(FullSchedule, TotalCraneHours),
    length(FullSchedule, NumScheduled),
    
    % Calcular quantos falharam
    length(BestSequence, TotalRequested),
    MissedVessels is TotalRequested - NumScheduled,

    writeln('---------------------------------------------------------'),
    format('| Metrica                 | Otimizado (~w Gruas)  |~n', [NumCranes]),
    writeln('---------------------------------------------------------'),
    format('| Atraso Total (horas)    |~t~22w |~n', [RealFinalDelay]),
    format('| Horas-Grua Usadas       |~t~22w |~n', [TotalCraneHours]),
    format('| Navios Escalonados      |~t~22w |~n', [NumScheduled]),
    format('| Navios Nao Agendados    |~t~22w |~n', [MissedVessels]),
    writeln('---------------------------------------------------------'),
    
    writeln('=================================================='), nl,
    !.

% ==============================================================================
% SELEÇÃO AUTOMÁTICA DE ALGORITMO
% ==============================================================================

% solve_with_best_algorithm(+Dock, +StaffList, +CraneList, +TimeLimit, +PopSize, +MaxGen)
% Seleciona e executa automaticamente o algoritmo de escalonamento mais adequado
% com base na dimensão do problema, permitindo configuração do AG.
%
% Argumentos:
%   Dock: O identificador do cais.
%   StaffList: Lista de identificadores da equipa.
%   CraneList: Lista de identificadores das gruas.
%   TimeLimit: Tempo máximo (segundos) para o cálculo (critério de paragem do AG).
%   PopSize: Tamanho da população para o Algoritmo Genético (se for selecionado).
%   MaxGen: Número máximo de gerações para o Algoritmo Genético (se for selecionado).
%
% Política de Seleção:
%   - Instância Pequena (<= 5 navios): Força Bruta (PopSize e MaxGen são ignorados).
%   - Instância Média (6 a 10 navios): Heurística Greedy (PopSize e MaxGen são ignorados).
%   - Instância Grande (> 10 navios): Algoritmo Genético (usa PopSize e MaxGen fornecidos).

solve_with_best_algorithm(Dock, StaffList, CraneList, TimeLimit, PopSize, MaxGen) :-
    % 1. Avaliar a Escala do Problema
    findall(V, vessel(V,_,_,_,_), VesselList),
    length(VesselList, NumVessels),

    % 2. Definir Limiares de Escala
    SmallLimit = 5,   % 5! = 120 (Muito Rápido)
    MediumLimit = 10, % 10! = 3.6M (Limite do aceitável para FB)

    nl, write('=================================================='), nl,
    write('    SISTEMA DE SELECAO AUTOMATICA DE ALGORITMO    '), nl,
    write('=================================================='), nl,
    format('Analise: Detetados ~w navios no registo diario.~n', [NumVessels]),

    % 3. Aplicar Lógica de Seleção
    (   NumVessels =< SmallLimit ->
        % Caso: Instância Pequena -> Força Bruta
        write('Decisao: A escala do problema e PEQUENA.'), nl,
        write('Abordagem Selecionada: OTIMA (Algoritmo Forca Bruta).'), nl,
        format('Nota: Parametros AG (Pop=~w, Gen=~w) ignorados.~n', [PopSize, MaxGen]),
        start_analysis_bruteforce(Dock, StaffList, CraneList)

    ;   NumVessels > MediumLimit ->
        % Caso: Instância Grande -> Algoritmo Genético
        write('Decisao: A escala do problema e GRANDE.'), nl,
        write('Abordagem Selecionada: EVOLUTIVA (Algoritmo Genetico).'), nl,
        format('Configuracao AG: Populacao=~w, MaxGeracoes=~w, TempoLimite=~w s.~n', [PopSize, MaxGen, TimeLimit]),
        start_analysis_genetic(Dock, StaffList, CraneList, PopSize, MaxGen, TimeLimit)

    ;   % Caso: Instância Média -> Greedy
        write('Decisao: A escala do problema e MEDIA.'), nl,
        write('Abordagem Selecionada: HEURISTICA (Algoritmo Greedy).'), nl,
        format('Nota: Parametros AG (Pop=~w, Gen=~w) ignorados.~n', [PopSize, MaxGen]),
        start_analysis_greedy(Dock, StaffList, CraneList)
    ).

% ==============================================================================
% US 4.3.3 - REBALANCEAMENTO OTIMIZADO (VERSÃO FINAL COMPLETA)
% ==============================================================================

% us_4_3_3_rebalance_optimized(+DocksList, +TimeLimit, +PopSize, +MaxGen)
us_4_3_3_rebalance_optimized(DocksList, TimeLimit, PopSize, MaxGen) :-
    writeln('======================================================='), nl,
    writeln(' US 4.3.3 - REBALANCEAMENTO (COM UTILIZACAO DOCA)      '), nl,
    writeln('======================================================='), nl,

    % 1. Preparar Navios
    findall(V, vessel(V, _, _, _, _), AllVessels),
    findall(TIn-V, (member(V, AllVessels), vessel(V, TIn, _, _, _)), Pairs),
    keysort(Pairs, SortedPairs),
    findall(V, member(_-V, SortedPairs), SortedVessels),
    
    length(SortedVessels, NumV),
    format('Navios a distribuir: ~w~n', [NumV]),

    % 2. Inicializar Cais
    init_docks_auto(DocksList, InitialDockStates),

    % 3. Executar Distribuicao
    get_time(Ti),
    distribute_vessels_auto(SortedVessels, InitialDockStates, FinalState, TimeLimit, PopSize, MaxGen),
    get_time(Tf),
    T is Tf - Ti,

    % 4. Calcular Atraso Global REAL
    sum_final_delays(FinalState, TotalDelay),

    % 5. Apresentar Resultados Detalhados
    nl, writeln('--- RESULTADO FINAL DO REBALANCEAMENTO ---'),
    output_auto_results_detailed(FinalState),
    
    nl, writeln('--- RESUMO GLOBAL ---'),
    format('Tempo de computacao: ~3f segundos~n', [T]),
    format('Atraso Global Total (Soma real dos navios agendados): ~2f horas~n', [TotalDelay]),
    writeln('======================================================='), nl.

% Inicializa estados
init_docks_auto([], []).
init_docks_auto([dock(ID, CraneList, StaffList)|T], [dock_state(ID, CraneList, StaffList, 0, [], 'N/A')|T2]) :-
    init_docks_auto(T, T2).

% --- CICLO DE DISTRIBUIÇÃO ---
distribute_vessels_auto([], DocksState, DocksState, _, _, _).
distribute_vessels_auto([V|Vs], CurrentDocks, FinalDocks, TimeLimit, PopSize, MaxGen) :-
    find_best_dock_auto(V, CurrentDocks, BestIndex, NewDockState, TimeLimit, PopSize, MaxGen),
    update_dock_list_auto(CurrentDocks, BestIndex, NewDockState, UpdatedDocks),
    write('.'), flush_output,
    distribute_vessels_auto(Vs, UpdatedDocks, FinalDocks, TimeLimit, PopSize, MaxGen).

% --- LÓGICA DE DECISÃO ---
find_best_dock_auto(V, Docks, BestIndex, BestState, TimeLimit, PopSize, MaxGen) :-
    findall(
        Score-Index-NewState,
        (
            nth1(Index, Docks, State),
            simulate_assignment_auto(V, State, NewState, Score, TimeLimit, PopSize, MaxGen)
        ),
        Candidates
    ),
    keysort(Candidates, [BestScore-BestIndex-BestState|_]),
    (BestScore >= 99999 -> write('!') ; true).

% --- SIMULAÇÃO ---
simulate_assignment_auto(V, dock_state(ID, CraneList, StaffList, _, VList, _), 
                            dock_state(ID, CraneList, StaffList, ScorePenalizado, NewVList, AlgTag), Score, TimeLimit, PopSize, MaxGen) :-
    NewVList = [V|VList], 
    length(NewVList, NumVessels),
    
    (
        NumVessels =< 5 ->
        AlgTag = 'BruteForce',
        calc_delay_subset_bruteforce(NewVList, CraneList, StaffList, ScorePenalizado)
    ;
        NumVessels =< 10 ->
        AlgTag = 'Greedy',
        calc_delay_subset_greedy(NewVList, CraneList, StaffList, ScorePenalizado)
    ;
        AlgTag = 'Genetic',
        calc_delay_subset_genetic(NewVList, CraneList, StaffList, TimeLimit, PopSize, MaxGen, ScorePenalizado)
    ),
    Score is ScorePenalizado.

% --- ADAPTADORES ---

calc_delay_subset_bruteforce(VesselList, CraneList, StaffList, BestScore) :-
    findall(SeqScore, (
        permutation(VesselList, Seq),
        calculate_score_with_penalty(Seq, CraneList, StaffList, SeqScore, _)
    ), Scores),
    (Scores \= [] -> min_list(Scores, BestScore) ; BestScore = 99999).

calc_delay_subset_greedy(VesselList, CraneList, StaffList, Score) :-
    findall(TIn-V, (member(V, VesselList), vessel(V, TIn, _, _, _)), Pairs),
    keysort(Pairs, SortedPairs),
    findall(V, member(_-V, SortedPairs), SortedList),
    calculate_score_with_penalty(SortedList, CraneList, StaffList, Score, _).

calc_delay_subset_genetic(VesselList, CraneList, StaffList, TimeLimit, PopSize, MaxGen, Score) :-
    retractall(ga_conf(_,_,_,_,_)),
    assert(ga_conf(PopSize, 0.7, 0.1, MaxGen, TimeLimit)),
    generate_initial_population_subset(PopSize, VesselList, Population),
    
    % Avaliação constrained para o AG local
    evaluate_population_constrained(Population, StaffList, CraneList, PopEvaluated),
    get_time(StartTime),
    
    (   evolve_constrained(1, MaxGen, Population, PopEvaluated, StaffList, CraneList, 0.7, 0.1, StartTime, TimeLimit, _, BestVal)
    ->  Score = BestVal
    ;   Score = 99999
    ).

% ==============================================================================
%  PREDICADO CRÍTICO QUE FALTAVA (MOTOR DE AGENDAMENTO CONSTRAINED)
% ==============================================================================

generate_schedule_constrained(VesselSequence, CraneList, StaffList, FinalSchedule, TotalDelay, FinalAllocation) :-
    length(CraneList, NumCranes),
    length(StaffList, NumStaff),
    
    % --- CORREÇÃO CRÍTICA ---
    % Limita a capacidade ao menor recurso disponível.
    AvailableResources is min(NumCranes, NumStaff),
    
    length(Timelines, AvailableResources),
    maplist(=(0), Timelines),
    
    % Reutiliza o schedule_vessels existente no seu ficheiro
    schedule_vessels(VesselSequence, Timelines, [], TempSchedule, [], TempAllocation),
    
    reverse(TempSchedule, FinalSchedule),
    reverse(TempAllocation, FinalAllocation),
    sum_delays(FinalSchedule, TotalDelay).

% ==============================================================================
%  HELPERS DA US 4.3.3
% ==============================================================================

check_sequence_metrics(Sequence, CraneList, StaffList, RealDelay, NumDropped) :-
    generate_schedule_constrained(Sequence, CraneList, StaffList, Schedule, RealDelay, _),
    length(Sequence, TotalRequested),
    length(Schedule, TotalScheduled),
    NumDropped is TotalRequested - TotalScheduled.

calculate_score_with_penalty(Sequence, CraneList, StaffList, Score, RealDelay) :-
    check_sequence_metrics(Sequence, CraneList, StaffList, RealDelay, NumDropped),
    Penalty is NumDropped * 10000,
    Score is RealDelay + Penalty.

generate_initial_population_subset(0, _, []) :- !.
generate_initial_population_subset(N, List, [Ind|Rest]) :-
    N > 0, random_permutation(List, Ind), N1 is N - 1,
    generate_initial_population_subset(N1, List, Rest).

update_dock_list_auto([_|T], 1, NewElem, [NewElem|T]) :- !.
update_dock_list_auto([H|T], I, NewElem, [H|R]) :- 
    I > 1, I1 is I - 1, update_dock_list_auto(T, I1, NewElem, R).

sum_final_delays([], 0).
sum_final_delays([dock_state(_, CList, SList, _, VList, _)|T], Total) :-
    reverse(VList, OrderedVList),
    check_sequence_metrics(OrderedVList, CList, SList, RealDelay, _),
    sum_final_delays(T, Rest), 
    Total is RealDelay + Rest.

% --- VERSÕES CONSTRAINED PARA O GENÉTICO LOCAL ---
evaluate_population_constrained([], _, _, []).
evaluate_population_constrained([Ind|Rest], StaffList, CraneList, [Ind*TotalScore|RestEvaluated]) :-
    generate_schedule_constrained(Ind, CraneList, StaffList, FinalSchedule, ScheduleDelay, _),
    length(Ind, TotalVessels),
    length(FinalSchedule, ScheduledVessels),
    MissedCount is TotalVessels - ScheduledVessels,
    Penalty is MissedCount * 10000,
    TotalScore is ScheduleDelay + Penalty,
    evaluate_population_constrained(Rest, StaffList, CraneList, RestEvaluated).

evolve_constrained(Gen, MaxGen, Population, PopEvaluated, StaffList, CraneList, ProbCross, ProbMut, StartTime, TimeLimit, BestInd, BestVal) :-
    random_permutation(Population, ShuffledPop),
    crossover_population(ShuffledPop, ProbCross, Offspring),
    mutate_population(Offspring, ProbMut, MutatedOffspring),
    evaluate_population_constrained(MutatedOffspring, StaffList, CraneList, OffspringEvaluated),
    length(Population, PopSize),
    select_survivors(PopEvaluated, OffspringEvaluated, PopSize, NextGenPop),
    
    sort(2, @=<, OffspringEvaluated, [GenBestInd*GenBestVal|_]),
    get_time(Now), Elapsed is Now - StartTime,
    ( (Gen >= MaxGen ; Elapsed > TimeLimit) ->
        BestInd = GenBestInd, BestVal = GenBestVal
    ;
        NextGen is Gen + 1,
        evolve_constrained(NextGen, MaxGen, NextGenPop, _, StaffList, CraneList, ProbCross, ProbMut, StartTime, TimeLimit, BestInd, BestVal)
    ).

% --- OUTPUT DETALHADO ---

output_auto_results_detailed([]).
output_auto_results_detailed([dock_state(ID, CList, SList, _ScorePenalizado, VList, AlgTag)|T]) :-
    length(VList, Count),
    reverse(VList, OrderedVList),
    length(CList, NumCranes),
    length(SList, NumStaff),
    
    generate_schedule_constrained(OrderedVList, CList, SList, Schedule, RealDelay, Allocations),
    
    findall(ScheduledV, member((ScheduledV, _, _), Schedule), ScheduledList),
    subtract(OrderedVList, ScheduledList, SkippedVessels),

    calculate_dock_utilization(Schedule, NumCranes, NumStaff, UtilPercent, TotalHoursWorked, ActiveResources),
    
    writeln('-------------------------------------------------------'),
    format('>> CAIS ~w (Gruas: ~w | Staff: ~w)~n', [ID, CList, SList]),
    format('   - Metodo Otimizacao: ~w~n', [AlgTag]),
    format('   - Navios Candidatos: ~w (Total: ~w)~n', [OrderedVList, Count]),
    
    (SkippedVessels \= [] ->
        format('   - [!] NAVIOS NAO AGENDADOS (Excedem 24h): ~w~n', [SkippedVessels])
    ;
        writeln('   - Todos os navios foram agendados com sucesso.')
    ),

    format('   - Atraso Acumulado (Agendados): ~2f horas~n', [RealDelay]),
    format('   - RECURSOS ATIVOS: ~w (Minimo entre ~w Gruas e ~w Staff)~n', [ActiveResources, NumCranes, NumStaff]),
    format('   - UTILIZACAO EFETIVA: ~2f% (Trabalho: ~2f / Cap. Real: ~w h)~n', 
           [UtilPercent, TotalHoursWorked, ActiveResources*24]),
    nl,
    show_crane_timeline_and_utilization(Schedule, Allocations),
    nl,
    output_auto_results_detailed(T).

calculate_dock_utilization(Schedule, NumCranes, NumStaff, Percent, TotalHours, ActiveResources) :-
    findall(Dur, (member((V, _, _), Schedule), vessel(V, _, _, U, L), Dur is U + L), Durations),
    sum_list(Durations, TotalHours),
    ActiveResources is min(NumCranes, NumStaff),
    TotalCapacity is ActiveResources * 24,
    (TotalCapacity > 0 -> Percent is (TotalHours / TotalCapacity) * 100 ; Percent is 0).