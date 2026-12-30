package javiz;

import com.sun.source.tree.*;
import com.sun.source.util.TreeScanner;
import java.util.*;
import java.util.function.ToIntFunction;
import javax.lang.model.element.Modifier;
import static javiz.Model.*;
import static javiz.Spring.simple;

// Zachowujemy tylko obserwacje potrzebne po rozwiązaniu typów. Drzewa javac
// mogą zostać zwolnione po przetworzeniu bieżącej partii plików.
final class PatternFacts {
    record Call(String receiver, String name, int line, boolean passesThis) {}
    final Set<String> parents = new HashSet<>();
    final List<Field> shared = new ArrayList<>(), constants = new ArrayList<>();
    final List<Field> publicInstances = new ArrayList<>();
    final List<Operation> methods = new ArrayList<>();
    final boolean abstractType;

    PatternFacts(Type type, ClassTree tree, ToIntFunction<Tree> line) {
        abstractType = type.kind().equals("interface") || tree.getModifiers().getFlags().contains(Modifier.ABSTRACT);
        for (Tree parent : tree.getImplementsClause()) parents.add(raw(parent.toString()));
        if (tree.getExtendsClause()!=null) parents.add(raw(tree.getExtendsClause().toString()));
        int field = 0;
        for (Tree member : tree.getMembers()) {
            if (member instanceof VariableTree v && v.getType()!=null) {
                Field f = type.fields().get(field++);
                if (v.getModifiers().getFlags().contains(Modifier.STATIC)) shared.add(f);
                if (v.getModifiers().getFlags().containsAll(Set.of(Modifier.STATIC,Modifier.PUBLIC,Modifier.FINAL)) &&
                        raw(f.type()).equals(type.name()) && v.getInitializer() instanceof NewClassTree && !type.kind().equals("enum"))
                    publicInstances.add(f);
                if (type.kind().equals("enum") && v.getInitializer() instanceof NewClassTree n &&
                    raw(f.type()).equals(type.name()) && n.getIdentifier().toString().equals(type.name())) constants.add(f);
            } else if (member instanceof MethodTree m) {
                methods.add(new Operation(type,methods.size(),m,line));
            }
        }
    }

    static String raw(String type) { return simple(type.split("<",2)[0]); }

    static final class Operation {
        final Type type;
        final int index;
        final Method method;
        final boolean isStatic, abstractMethod;
        final List<Call> calls = new ArrayList<>();
        final Set<String> created = new HashSet<>(), assigned = new HashSet<>(), returned = new HashSet<>();
        final List<String> params;
        final Set<String> iterated=new HashSet<>(), products=new HashSet<>();
        final Map<String,String> constructed=new HashMap<>();
        final Map<String,String> aliases=new HashMap<>();
        boolean guarded, copyConstructor;

        Operation(Type type, int index, MethodTree tree, ToIntFunction<Tree> line) {
            this.type=type;
            this.index=index;
            method=type.methods().get(index);
            isStatic=tree.getModifiers().getFlags().contains(Modifier.STATIC);
            abstractMethod=tree.getBody()==null;
            params=tree.getParameters().stream().map(p->raw(String.valueOf(p.getType()))).toList();
            if (!abstractMethod) new TreeScanner<Void,Void>() {
                private String key(Tree t) {
                    if (t instanceof IdentifierTree id) return id.getName().toString();
                    if (t instanceof MemberSelectTree m && m.getExpression() instanceof IdentifierTree id)
                        return id.getName().contentEquals("this") ? m.getIdentifier().toString() : m.toString();
                    return "";
                }
                @Override public Void visitClass(ClassTree t,Void p) { return null; }
                @Override public Void visitEnhancedForLoop(EnhancedForLoopTree t,Void p) {
                    iterated.add(key(t.getExpression()));
                    return super.visitEnhancedForLoop(t,p);
                }
                @Override public Void visitVariable(VariableTree t,Void p) {
                    if(t.getInitializer() instanceof NewClassTree n)
                        constructed.put(t.getName().toString(),raw(n.getIdentifier().toString()));
                    String source=key(t.getInitializer());
                    if (!source.isEmpty()) aliases.put(t.getName().toString(),source);
                    return super.visitVariable(t,p);
                }
                @Override public Void visitAssignment(AssignmentTree t,Void p) {
                    assigned.add(key(t.getVariable()));
                    return super.visitAssignment(t,p);
                }
                @Override public Void visitIf(IfTree t,Void p) {
                    guarded=true;
                    return super.visitIf(t,p);
                }
                @Override public Void visitConditionalExpression(ConditionalExpressionTree t,Void p) {
                    guarded=true;
                    return super.visitConditionalExpression(t,p);
                }
                @Override public Void visitReturn(ReturnTree t,Void p) {
                    if(t.getExpression() instanceof NewClassTree n)products.add(raw(n.getIdentifier().toString()));
                    String result=key(t.getExpression());
                    if(constructed.containsKey(result))products.add(constructed.get(result));
                    if (!result.isEmpty()) {
                        returned.add(result);
                        if (aliases.containsKey(result)) returned.add(aliases.get(result));
                    }
                    return super.visitReturn(t,p);
                }
                @Override public Void visitMemberReference(MemberReferenceTree t,Void p) {
                    if (t.getMode()==MemberReferenceTree.ReferenceMode.NEW) created.add(raw(t.getQualifierExpression().toString()));
                    return super.visitMemberReference(t,p);
                }
                @Override public Void visitNewClass(NewClassTree t,Void p) {
                    String name=raw(t.getIdentifier().toString());
                    created.add(name);
                    if (name.equals(type.name()) && t.getArguments().size()==1 &&
                        key(t.getArguments().getFirst()).equals("this")) copyConstructor=true;
                    return super.visitNewClass(t,p);
                }
                @Override public Void visitMethodInvocation(MethodInvocationTree t,Void p) {
                    Tree select=t.getMethodSelect();
                    String owner=select instanceof MemberSelectTree m?key(m.getExpression()):"this";
                    String name=select instanceof MemberSelectTree m?m.getIdentifier().toString():select.toString();
                    calls.add(new Call(owner,name,line.applyAsInt(t),t.getArguments().stream().anyMatch(a->key(a).equals("this"))));
                    return super.visitMethodInvocation(t,p);
                }
            }.scan(tree.getBody(),null);
        }
        String name() { return method.name(); }
        String result() { return raw(method.returns()); }
        boolean invokes(String receiver,String name) {
            return calls.stream().anyMatch(c->c.receiver().equals(receiver)&&c.name().equals(name));
        }
        boolean overrides(Operation base) { return name().equals(base.name()) && params.size()==base.params.size(); }
        Evidence at(String why) { return new Evidence(type.id(),index,method.line(),why,""); }
        Evidence named(String why) { return new Evidence(type.id(),index,method.line(),why,name()+"()"); }
    }
}
